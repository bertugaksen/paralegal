import os
import pytest

from core.kvkk_detector import KVKKDetector
from core.turkish_ner import TurkishNEREngine, _clean_entity_text, _chunk_text


class TestTurkishNERHelpers:
    def test_clean_entity_text_strips_turkish_suffixes(self):
        assert _clean_entity_text("Mehmet Yılmaz'ın,") == "Mehmet Yılmaz"
        assert _clean_entity_text("Ayşe Demir’den") == "Ayşe Demir"
        assert _clean_entity_text("  Kerem   Aksoy  ") == "Kerem Aksoy"

    def test_chunk_text_splits_long_document_with_overlap(self):
        long_text = ("Dava dosyası metni " * 120).strip()
        chunks = _chunk_text(long_text, chunk_chars=400, stride=80)
        assert len(chunks) > 2
        assert all(len(c) <= 450 for c in chunks)


class TestTurkishNERFallback:
    def test_missing_model_dir_degrades_gracefully(self, tmp_path, monkeypatch):
        TurkishNEREngine.reset()
        monkeypatch.setenv("PARALEGAL_NER_MODEL_DIR", str(tmp_path))
        assert TurkishNEREngine.is_available() is False
        assert TurkishNEREngine.extract_entities("Ahmet Kaya yarın duruşmaya katılacak.") == []
        # Bir sonraki testler için gerçek modeli tekrar yüklenebilir kıl
        TurkishNEREngine.reset()


class TestTurkishNERLiveONNX:
    def setup_method(self):
        TurkishNEREngine.reset()

    def test_model_loads_locally(self):
        if TurkishNEREngine.find_model_dir() is None:
            pytest.skip("Yerel ONNX NER modeli bulunamadı.")
        status = TurkishNEREngine.status()
        assert status["available"] is True
        assert status["model_dir"] is not None
        assert any("PER" in lbl for lbl in status["labels"])

    def test_extracts_unseen_person_and_org_from_legal_text(self):
        if TurkishNEREngine.find_model_dir() is None:
            pytest.skip("Yerel ONNX NER modeli bulunamadı.")
        sample = (
            "Tanık sıfatıyla dinlenen Selçuk Karaman'ın ifadesine göre, "
            "Kuzey Enerji yetkilisi Zeynep Arslan sözleşmeyi Kadıköy Moda şubesinde imzalamıştır. "
            "Konu hakkında Yargıtay içtihatları ve Türkiye Cumhuriyeti kanunları uyarınca karar verilir."
        )
        ents = TurkishNEREngine.extract_entities(sample)
        values = {e["value"].lower() for e in ents}
        assert any("selçuk" in v or "karaman" in v for v in values), f"Beklenen kişi bulunamadı: {ents}"
        assert any("zeynep" in v or "arslan" in v for v in values), f"Beklenen kişi bulunamadı: {ents}"
        assert all(e["approved"] is False for e in ents)
        assert all(e["source"] == "ner" for e in ents)
        # Genel yargı kurumları ve ülke adı filtrelenmeli
        assert "türkiye" not in values
        assert "yargıtay" not in values

    def test_hybrid_kvkk_detector_combines_regex_and_ner(self):
        if TurkishNEREngine.find_model_dir() is None:
            pytest.skip("Yerel ONNX NER modeli bulunamadı.")
        text = (
            "Davalı Selçuk Karaman (TC: 10000000146) tarafından gönderilen "
            "TR330006100519786457841326 IBAN numaralı ödemeye ilişkin Zeynep Arslan beyan vermiştir."
        )
        found = KVKKDetector.find_entities_in_text(text)
        cats = {f["category"] for f in found}
        vals_low = " ".join(f["value"].lower() for f in found)
        assert "TCKN" in cats
        assert "IBAN" in cats
        assert "karaman" in vals_low
        assert "arslan" in vals_low
