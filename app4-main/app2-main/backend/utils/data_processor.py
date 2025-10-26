import pandas as pd
import numpy as np
import json
import io
import base64
import matplotlib
matplotlib.use('Agg')  # Non-interactive backend
import matplotlib.pyplot as plt
import seaborn as sns
import plotly.express as px
import plotly.graph_objects as go
from sklearn.impute import SimpleImputer, KNNImputer
from sklearn.preprocessing import StandardScaler
from scipy import stats

class DataProcessor:
    """Handles all data processing and analysis operations"""
    
    @staticmethod
    def _sanitize_for_json(obj):
        """Replace NaN and Inf values with None for JSON compatibility"""
        if isinstance(obj, dict):
            return {k: DataProcessor._sanitize_for_json(v) for k, v in obj.items()}
        elif isinstance(obj, list):
            return [DataProcessor._sanitize_for_json(item) for item in obj]
        elif isinstance(obj, float):
            if np.isnan(obj) or np.isinf(obj):
                return None
            return obj
        return obj
    
    @staticmethod
    def get_data_overview(df: pd.DataFrame) -> dict:
        """Generate comprehensive data overview"""
        result = {
            "shape": {"rows": int(df.shape[0]), "columns": int(df.shape[1])},
            "columns": df.columns.tolist(),
            "dtypes": df.dtypes.astype(str).to_dict(),
            "head": df.head(10).to_dict(orient='records'),
            "missing_values": df.isnull().sum().to_dict(),
            "duplicate_count": int(df.duplicated().sum()),
            "memory_usage": float(df.memory_usage(deep=True).sum() / 1024**2)  # MB
        }
        return DataProcessor._sanitize_for_json(result)
    
    @staticmethod
    def get_statistics(df: pd.DataFrame) -> dict:
        """Get statistical summary of numerical columns"""
        numeric_df = df.select_dtypes(include=[np.number])
        if numeric_df.empty:
            return {"message": "No numeric columns found"}
        
        stats_dict = numeric_df.describe().to_dict()
        # Replace NaN and Inf values with None for JSON compatibility
        stats_dict = DataProcessor._sanitize_for_json(stats_dict)
        return stats_dict
    
    @staticmethod
    def get_missing_values_heatmap_data(df: pd.DataFrame) -> dict:
        """Generate missing values heatmap data for frontend"""
        missing_data = df.isnull().astype(int)
        
        return {
            "z": missing_data.values.tolist(),
            "x": missing_data.columns.tolist(),
            "y": list(range(len(missing_data))),
            "colorscale": "Viridis"
        }
    
    @staticmethod
    def get_correlation_matrix(df: pd.DataFrame) -> dict:
        """Calculate correlation matrix for numeric columns"""
        numeric_df = df.select_dtypes(include=[np.number])
        if numeric_df.empty or numeric_df.shape[1] < 2:
            return {"message": "Insufficient numeric columns for correlation"}
        
        corr_matrix = numeric_df.corr()
        
        result = {
            "matrix": corr_matrix.to_dict(),
            "columns": corr_matrix.columns.tolist(),
            "values": corr_matrix.values.tolist()
        }
        return DataProcessor._sanitize_for_json(result)
    
    @staticmethod
    def get_histogram_data(df: pd.DataFrame, columns: list) -> dict:
        """Generate histogram data for specified columns"""
        histograms = {}
        
        for col in columns:
            if col not in df.columns:
                continue
                
            if pd.api.types.is_numeric_dtype(df[col]):
                data = df[col].dropna()
                hist_data = {
                    "values": data.tolist(),
                    "mean": float(data.mean()),
                    "median": float(data.median()),
                    "std": float(data.std())
                }
                histograms[col] = hist_data
        
        return DataProcessor._sanitize_for_json(histograms)
    
    @staticmethod
    def analyze_variable(df: pd.DataFrame, variable: str) -> dict:
        """Comprehensive analysis of a single variable"""
        if variable not in df.columns:
            return {"error": f"Variable '{variable}' not found"}
        
        data = df[variable]
        is_numeric = pd.api.types.is_numeric_dtype(data)
        
        result = {
            "variable": variable,
            "dtype": str(data.dtype),
            "is_numeric": is_numeric,
            "missing_count": int(data.isnull().sum()),
            "missing_percentage": float(data.isnull().sum() / len(data) * 100),
            "unique_count": int(data.nunique())
        }
        
        if is_numeric:
            clean_data = data.dropna()
            
            # Basic statistics
            result["statistics"] = {
                "mean": float(clean_data.mean()),
                "median": float(clean_data.median()),
                "std": float(clean_data.std()),
                "min": float(clean_data.min()),
                "max": float(clean_data.max()),
                "q1": float(clean_data.quantile(0.25)),
                "q3": float(clean_data.quantile(0.75)),
                "skewness": float(clean_data.skew()),
                "kurtosis": float(clean_data.kurtosis())
            }
            
            # Outlier detection
            Q1 = clean_data.quantile(0.25)
            Q3 = clean_data.quantile(0.75)
            IQR = Q3 - Q1
            lower_bound = Q1 - 1.5 * IQR
            upper_bound = Q3 + 1.5 * IQR
            outliers = clean_data[(clean_data < lower_bound) | (clean_data > upper_bound)]
            
            result["outliers"] = {
                "count": int(len(outliers)),
                "percentage": float(len(outliers) / len(clean_data) * 100),
                "lower_bound": float(lower_bound),
                "upper_bound": float(upper_bound)
            }
            
            # Distribution data
            result["distribution"] = {
                "values": clean_data.tolist(),
                "bins": 30
            }
            
            # Correlation with other numeric columns
            numeric_df = df.select_dtypes(include=[np.number])
            if variable in numeric_df.columns and len(numeric_df.columns) > 1:
                correlations = numeric_df.corr()[variable].drop(variable).to_dict()
                result["correlations"] = correlations
        else:
            # Categorical variable analysis
            value_counts = data.value_counts()
            result["value_counts"] = value_counts.head(20).to_dict()
            result["top_values"] = value_counts.head(10).to_dict()
        
        return DataProcessor._sanitize_for_json(result)
    
    @staticmethod
    def apply_preprocessing(df: pd.DataFrame, options: dict) -> pd.DataFrame:
        """Apply preprocessing operations to dataframe"""
        df_copy = df.copy()
        
        # Handle missing values
        if options.get("handle_missing"):
            method = options.get("missing_method", "mean")
            numeric_cols = df_copy.select_dtypes(include=[np.number]).columns
            
            if method == "mean":
                imputer = SimpleImputer(strategy='mean')
            elif method == "median":
                imputer = SimpleImputer(strategy='median')
            elif method == "mode":
                imputer = SimpleImputer(strategy='most_frequent')
            elif method == "knn":
                imputer = KNNImputer(n_neighbors=5)
            else:
                imputer = SimpleImputer(strategy='mean')
            
            if len(numeric_cols) > 0:
                df_copy[numeric_cols] = imputer.fit_transform(df_copy[numeric_cols])
        
        # Remove outliers
        if options.get("remove_outliers"):
            numeric_cols = df_copy.select_dtypes(include=[np.number]).columns
            for col in numeric_cols:
                Q1 = df_copy[col].quantile(0.25)
                Q3 = df_copy[col].quantile(0.75)
                IQR = Q3 - Q1
                lower_bound = Q1 - 1.5 * IQR
                upper_bound = Q3 + 1.5 * IQR
                df_copy = df_copy[(df_copy[col] >= lower_bound) & (df_copy[col] <= upper_bound)]
        
        # Feature scaling
        if options.get("scale_features"):
            numeric_cols = df_copy.select_dtypes(include=[np.number]).columns
            if len(numeric_cols) > 0:
                scaler = StandardScaler()
                df_copy[numeric_cols] = scaler.fit_transform(df_copy[numeric_cols])
        
        return df_copy
