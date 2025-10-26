from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from fastapi.responses import FileResponse, JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Dict, Any, Optional
import uuid
from datetime import datetime, timezone
import pandas as pd
import io
from cryptography.fernet import Fernet
import json
import google.generativeai as genai

from utils.data_processor import DataProcessor
from utils.ml_trainer import MLTrainer

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Initialize Gemini AI
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
if GEMINI_API_KEY:
    genai.configure(api_key=GEMINI_API_KEY)

# Create directories for uploads and models
UPLOAD_DIR = ROOT_DIR / "uploads"
MODELS_DIR = ROOT_DIR / "models"
UPLOAD_DIR.mkdir(exist_ok=True)
MODELS_DIR.mkdir(exist_ok=True)

# Encryption key (in production, store securely)
ENCRYPTION_KEY = Fernet.generate_key()
cipher_suite = Fernet(ENCRYPTION_KEY)

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# In-memory storage for datasets (in production, use database or file system)
datasets_store = {}

# Define Models
class DatasetUploadResponse(BaseModel):
    dataset_id: str
    filename: str
    shape: Dict[str, int]
    columns: List[str]
    message: str

class PreprocessingOptions(BaseModel):
    dataset_id: str
    # Existing options
    handle_missing: bool = False
    missing_method: str = "mean"
    remove_outliers: bool = False
    scale_features: bool = False
    # Target Encoding
    apply_target_encoding: bool = False
    target_column: Optional[str] = None
    categorical_columns: List[str] = []
    smoothing: float = 1.0
    # Data Cleaning
    remove_duplicates: bool = False
    duplicate_subset: Optional[List[str]] = None
    duplicate_keep: str = "first"
    drop_columns: bool = False
    columns_to_drop: List[str] = []
    remove_constant_features: bool = False
    variance_threshold: float = 0.0
    convert_types: bool = False
    type_conversions: Dict[str, str] = {}

class ModelTrainRequest(BaseModel):
    dataset_id: str
    feature_cols: List[str]
    target_col: str
    model_name: str
    test_size: float = 0.2
    perform_cv: bool = False
    tune_hyperparameters: bool = False

class CompareModelsRequest(BaseModel):
    dataset_id: str
    feature_cols: List[str]
    target_col: str
    test_size: float = 0.2

class QuestionRequest(BaseModel):
    dataset_id: str
    question: str

# Helper functions
def encrypt_data(data: str) -> bytes:
    return cipher_suite.encrypt(data.encode())

def decrypt_data(encrypted_data: bytes) -> str:
    return cipher_suite.decrypt(encrypted_data).decode()

async def get_dataset_from_store(dataset_id: str):
    """Get dataset from memory store, with fallback to database"""
    if dataset_id in datasets_store:
        return datasets_store[dataset_id]["dataframe"]
    
    # Try to load from database
    db_dataset = await db.datasets.find_one({"dataset_id": dataset_id})
    if not db_dataset:
        return None
    
    # Dataset exists in DB but not in memory - need re-upload
    return None

async def generate_ai_response(prompt: str) -> str:
    """Generate AI response using Gemini"""
    try:
        if not GEMINI_API_KEY:
            return "AI features are not configured. Please add GEMINI_API_KEY to environment variables."
        
        # Use the latest available Gemini model
        model = genai.GenerativeModel('gemini-2.0-flash')
        response = model.generate_content(prompt)
        return response.text
    except Exception as e:
        logging.error(f"Gemini API error: {e}")
        return f"Error generating AI response: {str(e)}"

# Routes
@api_router.get("/")
async def root():
    return {"message": "Data Science Assistant API", "version": "1.0"}

@api_router.post("/upload", response_model=DatasetUploadResponse)
async def upload_dataset(file: UploadFile = File(...)):
    """Upload and process CSV dataset"""
    try:
        # Read file content
        content = await file.read()
        
        # Encrypt data
        encrypted_data = encrypt_data(content.decode('utf-8', errors='ignore'))
        
        # Decrypt and load as DataFrame
        decrypted_data = decrypt_data(encrypted_data)
        df = pd.read_csv(io.StringIO(decrypted_data), low_memory=False)
        
        # Generate unique dataset ID
        dataset_id = str(uuid.uuid4())
        
        # Store dataset
        datasets_store[dataset_id] = {
            "dataframe": df,
            "filename": file.filename,
            "uploaded_at": datetime.now(timezone.utc).isoformat(),
            "encrypted_data": encrypted_data
        }
        
        # Save to database
        await db.datasets.insert_one({
            "dataset_id": dataset_id,
            "filename": file.filename,
            "shape": {"rows": df.shape[0], "columns": df.shape[1]},
            "columns": df.columns.tolist(),
            "uploaded_at": datetime.now(timezone.utc).isoformat()
        })
        
        return DatasetUploadResponse(
            dataset_id=dataset_id,
            filename=file.filename,
            shape={"rows": df.shape[0], "columns": df.shape[1]},
            columns=df.columns.tolist(),
            message="Dataset uploaded and encrypted successfully"
        )
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Error uploading file: {str(e)}")

@api_router.get("/dataset/{dataset_id}/overview")
async def get_dataset_overview(dataset_id: str):
    """Get comprehensive overview of dataset"""
    if dataset_id not in datasets_store:
        # Try to load from database if not in memory
        db_dataset = await db.datasets.find_one({"dataset_id": dataset_id})
        if not db_dataset:
            raise HTTPException(status_code=404, detail="Dataset not found")
        # If found in DB but not in memory, inform user to re-upload
        raise HTTPException(status_code=410, detail="Dataset expired. Please re-upload your file.")
    
    df = datasets_store[dataset_id]["dataframe"]
    overview = DataProcessor.get_data_overview(df)
    return overview

@api_router.get("/dataset/{dataset_id}/statistics")
async def get_statistics(dataset_id: str):
    """Get statistical summary of dataset"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    stats = DataProcessor.get_statistics(df)
    return stats

@api_router.get("/dataset/{dataset_id}/missing-heatmap")
async def get_missing_heatmap(dataset_id: str):
    """Get missing values heatmap data"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    heatmap_data = DataProcessor.get_missing_values_heatmap_data(df)
    return heatmap_data

@api_router.get("/dataset/{dataset_id}/correlation")
async def get_correlation(dataset_id: str):
    """Get correlation matrix"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    correlation = DataProcessor.get_correlation_matrix(df)
    return correlation

@api_router.post("/dataset/{dataset_id}/histograms")
async def get_histograms(dataset_id: str, columns: List[str]):
    """Get histogram data for specified columns"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    histograms = DataProcessor.get_histogram_data(df, columns)
    return histograms

@api_router.get("/dataset/{dataset_id}/variable/{variable}")
async def analyze_variable(dataset_id: str, variable: str):
    """Comprehensive analysis of a single variable"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    analysis = DataProcessor.analyze_variable(df, variable)
    return analysis

@api_router.post("/dataset/preprocess")
async def preprocess_dataset(options: PreprocessingOptions):
    """Apply preprocessing to dataset"""
    if options.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[options.dataset_id]["dataframe"]
    
    # Apply preprocessing
    processed_df, preprocessing_info = DataProcessor.apply_preprocessing(df, options.dict())
    
    # Create new dataset ID for processed data
    new_dataset_id = str(uuid.uuid4())
    datasets_store[new_dataset_id] = {
        "dataframe": processed_df,
        "filename": f"preprocessed_{datasets_store[options.dataset_id]['filename']}",
        "uploaded_at": datetime.now(timezone.utc).isoformat(),
        "parent_id": options.dataset_id,
        "preprocessing_info": preprocessing_info
    }
    
    return {
        "dataset_id": new_dataset_id,
        "message": "Preprocessing applied successfully",
        "shape": {"rows": processed_df.shape[0], "columns": processed_df.shape[1]},
        "preprocessing_info": preprocessing_info,
        "new_columns": [col for col in processed_df.columns if col not in df.columns]
    }

@api_router.post("/model/train")
async def train_model(request: ModelTrainRequest):
    """Train machine learning model"""
    if request.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[request.dataset_id]["dataframe"]
    
    try:
        result = MLTrainer.train_model(
            df=df,
            feature_cols=request.feature_cols,
            target_col=request.target_col,
            model_name=request.model_name,
            test_size=request.test_size,
            perform_cv=request.perform_cv,
            tune_hyperparameters=request.tune_hyperparameters
        )
        
        if "error" in result:
            raise HTTPException(status_code=400, detail=result["error"])
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Training error: {str(e)}")

@api_router.post("/model/compare")
async def compare_models(request: CompareModelsRequest):
    """Compare multiple ML models"""
    if request.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[request.dataset_id]["dataframe"]
    
    try:
        results = MLTrainer.compare_models(
            df=df,
            feature_cols=request.feature_cols,
            target_col=request.target_col,
            test_size=request.test_size
        )
        return results
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Comparison error: {str(e)}")

@api_router.post("/dataset/question")
async def ask_question(request: QuestionRequest):
    """Ask questions about the dataset using AI"""
    if request.dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[request.dataset_id]["dataframe"]
    
    # Create context about the dataset
    context = f"""
    Dataset Information:
    - Shape: {df.shape[0]} rows, {df.shape[1]} columns
    - Columns: {', '.join(df.columns.tolist())}
    - Data types: {df.dtypes.to_dict()}
    - Missing values: {df.isnull().sum().to_dict()}
    
    User Question: {request.question}
    
    Please provide a helpful and accurate answer based on the dataset information.
    """
    
    response = await generate_ai_response(context)
    return {"answer": response}

@api_router.get("/dataset/{dataset_id}/columns-info")
async def get_columns_info(dataset_id: str):
    """Get information about categorical and numerical columns"""
    if dataset_id not in datasets_store:
        raise HTTPException(status_code=404, detail="Dataset not found")
    
    df = datasets_store[dataset_id]["dataframe"]
    
    categorical_cols = []
    numerical_cols = []
    
    for col in df.columns:
        if df[col].dtype in ['object', 'category'] or df[col].nunique() < 50:
            categorical_cols.append({
                "name": col,
                "unique_count": int(df[col].nunique()),
                "dtype": str(df[col].dtype)
            })
        elif pd.api.types.is_numeric_dtype(df[col]):
            numerical_cols.append({
                "name": col,
                "dtype": str(df[col].dtype),
                "min": float(df[col].min()) if not pd.isna(df[col].min()) else None,
                "max": float(df[col].max()) if not pd.isna(df[col].max()) else None
            })
    
    return {
        "categorical_columns": categorical_cols,
        "numerical_columns": numerical_cols
    }

@api_router.get("/datasets")
async def list_datasets():
    """List all uploaded datasets"""
    datasets = await db.datasets.find({}, {"_id": 0}).to_list(100)
    return {"datasets": datasets}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()