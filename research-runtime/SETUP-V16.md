# Recreate optional local runtime
The source ZIP intentionally excludes model weights, tokenizers and installed binaries. 
- Python 3.12; install onnxruntime==1.32.0, tokenizers==0.21.4 and NumPy in research-runtime/runtime (e.g. python -m pip install --target research-runtime/runtime onnxruntime==1.32.0 tokenizers==0.21.4 numpy).
- Obtain only the two pinned public model files, tokenizer.json and config.json from their original model repos; use license files/metadata supplied in this ZIP and verify checksums before inference.
  - `onnx-community/multilingual-MiniLMv2-L6-mnli-xnli-ONNX` revision `ca5daf3d11b6c4b3143b1f4602a2edfb64c3ad7e`, `onnx/model_int8.onnx` → research-runtime/models/minilm/model.onnx
  - `MoritzLaurer/mDeBERTa-v3-base-mnli-xnli` revision `8adb042d524ecd5c26d3e3ba0e3fbcf7e2d0864c`, `onnx/model_quantized.onnx` → research-runtime/models/deberta/model.onnx
- Use each folder's checksums.sha256. Build frontend with npm ci && npm run build, then python research-runtime/serve.py. Local inference uses advisory models only. Onnxruntime doesn't fit automatically in a static frontend deploy.
