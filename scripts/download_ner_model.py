"""
Paralegal - Yerel Türkçe NER ONNX Model İndirme Betiği
%100 çevrimdışı kullanım için pre-quantized (int8) Türkçe BERT-NER ONNX modelini
assets/models/turkish-ner-onnx/ dizinine indirir.

Kaynak: akdeniz27/bert-base-turkish-cased-ner-quantized (~110 MB)
"""

from pathlib import Path
from huggingface_hub import hf_hub_download

REPO_ID = "akdeniz27/bert-base-turkish-cased-ner-quantized"
FILES = ("config.json", "tokenizer.json", "model_quantized.onnx")
TARGET_DIR = Path(__file__).resolve().parent.parent / "assets" / "models" / "turkish-ner-onnx"


def main():
    TARGET_DIR.mkdir(parents=True, exist_ok=True)
    for filename in FILES:
        dest = TARGET_DIR / filename
        if dest.is_file() and dest.stat().st_size > 0:
            print(f"[SKIP] {dest.name} zaten mevcut ({dest.stat().st_size / (1024*1024):.1f} MB)")
            continue
        print(f"[DOWNLOAD] {REPO_ID}/{filename} ...")
        hf_hub_download(
            repo_id=REPO_ID,
            filename=filename,
            local_dir=str(TARGET_DIR),
        )
        print(f"[OK] {dest.name} indirildi ({dest.stat().st_size / (1024*1024):.1f} MB)")

    print(f"\nModel hazır: {TARGET_DIR}")


if __name__ == "__main__":
    main()
