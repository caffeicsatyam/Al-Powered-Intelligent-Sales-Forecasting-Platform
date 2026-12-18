# ML Pipeline & AI Orchestration Reference

## Lead Conversion Model (`app/ml/`)
- **Training**: `app/ml/train_model.py` trains the `scikit-learn` conversion prediction pipeline and exports:
  - `app/ml/conversion_model.joblib` (serialized model artifact)
  - `app/ml/conversion_model.metrics.json` (evaluation metrics)
- **Inference**: `app/ml/predict.py` loads `conversion_model.joblib` to score leads by conversion probability.

## LangGraph Chatbot (`app/services/chatbot_graph.py`)
- Built on `langgraph>=1.0.0`, `langchain-core>=1.0.0`, and `langchain-google-genai>=4.0.0` (with `google-genai` and `groq` support).
- Encapsulates multi-step sales intelligence reasoning, lead context retrieval, and structured responses.
