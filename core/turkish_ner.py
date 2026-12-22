"""
Paralegal - Yerel Türkçe NER (Named Entity Recognition) ONNX Motoru
%100 Çevrimdışı, Sıfır Bulut, CPU Üzerinde Hızlı Çıkarım (onnxruntime + tokenizers).

Desteklenen Varlık Etiketleri (BIO şeması):
- PER -> TARAF_ISMI (kişi adları / soyadları, Türkçe ek almış hâller dâhil)
- ORG -> SIRKET_UNVANI (şirketler, bankalar, özel kurumlar)
- LOC -> ADRES (yer/semt/ilçe/şehir bağlamlı adres parçaları — 2+ kelimeli veya yüksek güvenli)

Model dizini arama sırası:
1. Ortam değişkeni: PARALEGAL_NER_MODEL_DIR
2. Proje / PyInstaller paketi içi: assets/models/turkish-ner-onnx/
3. Kullanıcı veri dizini: ~/.paralegal/models/turkish-ner-onnx/

Model dosyası mevcut değilse motor hata fırlatmaz; sessizce devre dışı kalır
ve KVKKDetector mevcut kural/regex motoruyla çalışmaya devam eder.
"""

import json
import os
import re
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from core.scoring import NegativeFilterEngine
from core.utils import get_logger

_LOGGER = get_logger("turkish_ner")

# Desteklenen model dosyaları (int8 quantized öncelikli)
_MODEL_CANDIDATES = ("model_quantized.onnx", "model.onnx")
_TOKENIZER_FILE = "tokenizer.json"
_CONFIG_FILE = "config.json"

# Maksimum BERT token uzunluğu ve kayan pencere (sliding window) çakışması
_MAX_SEQ_LEN = 256
_STRIDE_CHARS = 120
_CHUNK_CHARS = 900

# Genel ülke / soyut hukuk terimleri (gereksiz gürültü azaltma)
_GENERIC_LOC_SKIP = {
    "türkiye", "t.c.", "tc", "avrupa", "ab", "dünya",
}
_GENERIC_ORG_SKIP = {
    "tbmm", "anayasa mahkemesi", "yargıtay", "danıştay", "sayıştay",
    "hsk", "adalet bakanlığı", "türkiye cumhuriyeti",
}

# Türkçe kesme işareti varyasyonları
_APOSTROPHE_RE = re.compile(r"['’ʼ‘`´].*$")

# ASCII uyumlu (İ/I, Ş/S, Ğ/G vb.) mahkeme/kurum başlığı koruması
_TR_ASCII_MAP = str.maketrans({
    "ç": "c", "ğ": "g", "ı": "i", "İ": "i", "ö": "o", "ş": "s", "ü": "u",
    "Ç": "c", "Ğ": "g", "I": "i", "Ö": "o", "Ş": "s", "Ü": "u",
})
_COURT_STEMS_ASCII = (
    "mahkemes", "mahkeme", "hakimlig", "savcilig", "bassavcilig",
    "dairesi", "daire baskan", "yargitay", "danistay", "sayistay",
    "anayasa mahk", "icra mudurl", "icra daire", "noterlig",
)


def _is_court_heading_ascii_safe(text: str) -> bool:
    norm = text.translate(_TR_ASCII_MAP).lower()
    return any(stem in norm for stem in _COURT_STEMS_ASCII)


def _clean_entity_text(raw: str) -> str:
    """NER çıktısındaki baş/son noktalama ve kesme ekini temizler."""
    text = " ".join(raw.replace("\u00a0", " ").split()).strip()
    text = text.strip(" ,;:.!?()[]{}\"'`“”‘’-/\\")
    if "'" in text or "’" in text or "ʼ" in text:
        root = _APOSTROPHE_RE.sub("", text).strip()
        if len(root) >= 3:
            text = root
    return text


def _softmax(logits: np.ndarray) -> np.ndarray:
    """Sayısal olarak kararlı satır bazlı softmax."""
    shifted = logits - np.max(logits, axis=-1, keepdims=True)
    exp_v = np.exp(shifted)
    return exp_v / np.sum(exp_v, axis=-1, keepdims=True)


def _chunk_text(text: str, chunk_chars: int = _CHUNK_CHARS, stride: int = _STRIDE_CHARS) -> List[str]:
    """Uzun sayfaları BERT token sınırını aşmayacak çakışmalı metin parçalarına böler."""
    if len(text) <= chunk_chars:
        return [text]
    chunks: List[str] = []
    start = 0
    total = len(text)
    while start < total:
        end = min(total, start + chunk_chars)
        if end < total:
            # Kelime ortasından kesmemeye çalış
            space_pos = text.rfind(" ", start + chunk_chars // 2, end)
            if space_pos != -1:
                end = space_pos
        chunks.append(text[start:end])
        if end >= total:
            break
        start = max(start + 1, end - stride)
    return chunks


class TurkishNEREngine:
    """Singleton ONNX Runtime Türkçe NER motoru."""

    _lock = threading.Lock()
    _initialized = False
    _available = False
    _session: Any = None
    _tokenizer: Any = None
    _id2label: Dict[int, str] = {}
    _input_names: List[str] = []
    _model_dir: Optional[Path] = None

    @classmethod
    def get_candidate_model_dirs(cls) -> List[Path]:
        """Model dosyalarının aranacağı olası dizinleri öncelik sırasıyla döndürür."""
        env_dir = os.environ.get("PARALEGAL_NER_MODEL_DIR", "").strip()
        if env_dir:
            return [Path(env_dir)]

        dirs: List[Path] = []
        # Proje kökü / PyInstaller _MEIPASS
        base_root = Path(__file__).resolve().parent.parent
        dirs.append(base_root / "assets" / "models" / "turkish-ner-onnx")

        # Kullanıcı profili dizini (isteğe bağlı indirme konumu)
        dirs.append(Path.home() / ".paralegal" / "models" / "turkish-ner-onnx")
        return dirs

    @classmethod
    def find_model_dir(cls) -> Optional[Path]:
        """Geçerli ONNX model + tokenizer + config içeren ilk dizini döndürür."""
        for d in cls.get_candidate_model_dirs():
            if not d.is_dir():
                continue
            has_model = any((d / m).is_file() for m in _MODEL_CANDIDATES)
            if has_model and (d / _TOKENIZER_FILE).is_file() and (d / _CONFIG_FILE).is_file():
                return d
        return None

    @classmethod
    def is_available(cls) -> bool:
        """Model yüklü ve çalışmaya hazır mı?"""
        if not cls._initialized:
            cls._lazy_load()
        return cls._available

    @classmethod
    def status(cls) -> Dict[str, Any]:
        """Sağlık / durum uç noktası için NER motor bilgisi."""
        if not cls._initialized:
            cls._lazy_load()
        return {
            "available": cls._available,
            "model_dir": str(cls._model_dir) if cls._model_dir else None,
            "labels": sorted(set(cls._id2label.values())) if cls._id2label else [],
        }

    @classmethod
    def reset(cls) -> None:
        """Testlerde motoru sıfırlamak için kullanılır."""
        with cls._lock:
            cls._initialized = False
            cls._available = False
            cls._session = None
            cls._tokenizer = None
            cls._id2label = {}
            cls._input_names = []
            cls._model_dir = None

    @classmethod
    def _lazy_load(cls) -> None:
        with cls._lock:
            if cls._initialized:
                return
            cls._initialized = True

            model_dir = cls.find_model_dir()
            if not model_dir:
                _LOGGER.info("Yerel Türkçe NER modeli bulunamadı; yalnızca regex/kural motoru aktif.")
                return

            try:
                import onnxruntime as ort
                from tokenizers import Tokenizer
            except ImportError as exc:
                _LOGGER.info("ONNX NER bağımlılıkları eksik (%s); yalnızca regex/kural motoru aktif.", exc)
                return

            model_path = next((model_dir / m for m in _MODEL_CANDIDATES if (model_dir / m).is_file()), None)
            if model_path is None:
                return

            try:
                cfg_data = json.loads((model_dir / _CONFIG_FILE).read_text(encoding="utf-8"))
                raw_id2label = cfg_data.get("id2label") or {}
                cls._id2label = {int(k): str(v) for k, v in raw_id2label.items()}

                tokenizer = Tokenizer.from_file(str(model_dir / _TOKENIZER_FILE))
                if hasattr(tokenizer, "enable_truncation"):
                    tokenizer.enable_truncation(max_length=_MAX_SEQ_LEN)

                sess_opts = ort.SessionOptions()
                sess_opts.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
                session = ort.InferenceSession(
                    str(model_path),
                    sess_options=sess_opts,
                    providers=["CPUExecutionProvider"],
                )

                cls._tokenizer = tokenizer
                cls._session = session
                cls._input_names = [inp.name for inp in session.get_inputs()]
                cls._model_dir = model_dir
                cls._available = True
                _LOGGER.info("Yerel Türkçe NER modeli yüklendi: %s", model_path)
            except Exception as exc:
                _LOGGER.warning("Yerel Türkçe NER modeli yüklenemedi (%s); fallback aktif.", exc)
                cls._available = False

    @classmethod
    def _aggregate_bio_spans(
        cls,
        text: str,
        offsets: List[Tuple[int, int]],
        label_ids: np.ndarray,
        probs: np.ndarray,
        min_confidence: float,
    ) -> List[Dict[str, Any]]:
        """Token düzeyindeki BIO etiketlerini karakter ofsetleriyle birleştirip varlık üretir."""
        spans: List[Dict[str, Any]] = []
        current_type: Optional[str] = None
        current_start: int = 0
        current_end: int = 0
        current_scores: List[float] = []

        def flush():
            nonlocal current_type, current_start, current_end, current_scores
            if current_type and current_end > current_start:
                avg_score = float(sum(current_scores) / max(1, len(current_scores)))
                if avg_score >= min_confidence:
                    raw_val = text[current_start:current_end]
                    spans.append({
                        "entity_group": current_type,
                        "raw": raw_val,
                        "score": round(avg_score, 4),
                    })
            current_type = None
            current_start = 0
            current_end = 0
            current_scores = []

        for idx, (s, e) in enumerate(offsets):
            # Özel token'lar ([CLS], [SEP], [PAD]) genelde (0, 0) ofsetine sahiptir
            if s == 0 and e == 0:
                flush()
                continue

            lid = int(label_ids[idx])
            label = cls._id2label.get(lid, "O")
            score = float(probs[idx, lid])

            if label == "O" or "-" not in label:
                flush()
                continue

            prefix, ent_type = label.split("-", 1)
            if prefix == "B":
                flush()
                current_type = ent_type
                current_start = s
                current_end = e
                current_scores = [score]
            elif prefix == "I" and current_type == ent_type:
                current_end = e
                current_scores.append(score)
            else:
                flush()
                current_type = ent_type
                current_start = s
                current_end = e
                current_scores = [score]

        flush()
        return spans

    @classmethod
    def extract_entities(
        cls,
        text: str,
        min_confidence: float = 0.72,
    ) -> List[Dict[str, Any]]:
        """
        Verilen Türkçe metinden ONNX NER modeliyle kişi/kurum/yer varlıklarını çıkarır.
        Her çıktı öğesi: {"category", "value", "confidence", "approved": False, "source": "ner"}
        """
        if not text or not text.strip():
            return []
        if not cls._initialized:
            cls._lazy_load()
        if not cls._available or cls._session is None or cls._tokenizer is None:
            return []

        results: List[Dict[str, Any]] = []
        seen = set()

        for chunk in _chunk_text(text):
            try:
                encoded = cls._tokenizer.encode(chunk)
                ids = encoded.ids[:_MAX_SEQ_LEN]
                attn = encoded.attention_mask[:_MAX_SEQ_LEN]
                tids = encoded.type_ids[:_MAX_SEQ_LEN]
                offsets = encoded.offsets[:_MAX_SEQ_LEN]
                input_ids = np.array([ids], dtype=np.int64)
                attention_mask = np.array([attn], dtype=np.int64)
                feed: Dict[str, Any] = {
                    "input_ids": input_ids,
                }
                if "attention_mask" in cls._input_names:
                    feed["attention_mask"] = attention_mask
                if "token_type_ids" in cls._input_names:
                    feed["token_type_ids"] = np.array([tids], dtype=np.int64)

                outputs = cls._session.run(None, feed)
                logits = outputs[0][0]  # (seq_len, num_labels)
                probs = _softmax(logits)
                pred_ids = np.argmax(probs, axis=-1)

                spans = cls._aggregate_bio_spans(
                    text=chunk,
                    offsets=offsets,
                    label_ids=pred_ids,
                    probs=probs,
                    min_confidence=min_confidence,
                )

                for sp in spans:
                    ent_group = sp["entity_group"]
                    val = _clean_entity_text(sp["raw"])
                    if len(val) < 3 or val.isdigit():
                        continue
                    low = val.lower()

                    if ent_group == "PER":
                        if NegativeFilterEngine.is_court_or_chamber(val) or _is_court_heading_ascii_safe(val):
                            continue
                        if NegativeFilterEngine.is_procedural_or_header(val):
                            continue
                        if NegativeFilterEngine.is_institution(val):
                            continue
                        category = "TARAF_ISMI"
                    elif ent_group == "ORG":
                        if low in _GENERIC_ORG_SKIP:
                            continue
                        if NegativeFilterEngine.is_court_or_chamber(val) or _is_court_heading_ascii_safe(val):
                            continue
                        category = "SIRKET_UNVANI"
                    elif ent_group == "LOC":
                        if low in _GENERIC_LOC_SKIP:
                            continue
                        # Tek kelimelik çok genel yer adlarında gürültüyü önlemek için
                        # yalnızca 2+ kelimeli veya yüksek güvenli yerleri adres adayı yap
                        if len(val.split()) < 2 and sp["score"] < 0.90:
                            continue
                        category = "ADRES"
                    else:
                        continue

                    dedup_key = (category, low)
                    if dedup_key in seen:
                        continue
                    seen.add(dedup_key)

                    results.append({
                        "category": category,
                        "value": val,
                        "confidence": min(0.94, max(0.70, sp["score"])),
                        "approved": False,  # NER önerileri Tier-2 (avukat onayı için)
                        "source": "ner",
                    })
            except Exception as exc:
                _LOGGER.warning("NER chunk çıkarım hatası: %s", exc)
                continue

        return results
