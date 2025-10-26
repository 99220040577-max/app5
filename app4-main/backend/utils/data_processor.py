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
    def remove_duplicates(df: pd.DataFrame, subset: list = None, keep: str = 'first') -> pd.DataFrame:
        """
        Remove duplicate rows from dataframe
        
        Args:
            df: DataFrame
            subset: Column labels to consider for identifying duplicates
            keep: Which duplicates to keep ('first', 'last', or False to drop all)
        
        Returns:
            DataFrame with duplicates removed
        """
        df_copy = df.copy()
        before_count = len(df_copy)
        
        if subset and len(subset) > 0:
            df_copy = df_copy.drop_duplicates(subset=subset, keep=keep)
        else:
            df_copy = df_copy.drop_duplicates(keep=keep)
        
        after_count = len(df_copy)
        removed_count = before_count - after_count
        
        return df_copy, removed_count
    
    @staticmethod
    def drop_columns(df: pd.DataFrame, columns: list) -> pd.DataFrame:
        """
        Drop specified columns from dataframe
        
        Args:
            df: DataFrame
            columns: List of column names to drop
        
        Returns:
            DataFrame with columns dropped
        """
        df_copy = df.copy()
        existing_columns = [col for col in columns if col in df_copy.columns]
        
        if existing_columns:
            df_copy = df_copy.drop(columns=existing_columns)
        
        return df_copy, existing_columns
    
    @staticmethod
    def handle_constant_features(df: pd.DataFrame, threshold: float = 0.0) -> pd.DataFrame:
        """
        Remove constant or zero-variance features
        
        Args:
            df: DataFrame
            threshold: Variance threshold (default 0.0 for constant features)
        
        Returns:
            DataFrame with constant features removed
        """
        df_copy = df.copy()
        numeric_cols = df_copy.select_dtypes(include=[np.number]).columns
        
        constant_cols = []
        for col in numeric_cols:
            if df_copy[col].var() <= threshold:
                constant_cols.append(col)
        
        if constant_cols:
            df_copy = df_copy.drop(columns=constant_cols)
        
        return df_copy, constant_cols
    
    @staticmethod
    def convert_data_types(df: pd.DataFrame, conversions: dict) -> pd.DataFrame:
        """
        Convert data types of specified columns
        
        Args:
            df: DataFrame
            conversions: Dictionary mapping column names to target data types
                        e.g., {'column1': 'int', 'column2': 'float', 'column3': 'str'}
        
        Returns:
            DataFrame with converted data types
        """
        df_copy = df.copy()
        conversion_results = {}
        
        for column, target_type in conversions.items():
            if column not in df_copy.columns:
                conversion_results[column] = {"status": "error", "message": "Column not found"}
                continue
            
            try:
                if target_type in ['int', 'int64', 'int32']:
                    df_copy[column] = pd.to_numeric(df_copy[column], errors='coerce').astype('Int64')
                elif target_type in ['float', 'float64', 'float32']:
                    df_copy[column] = pd.to_numeric(df_copy[column], errors='coerce').astype('float64')
                elif target_type in ['str', 'string', 'object']:
                    df_copy[column] = df_copy[column].astype(str)
                elif target_type in ['bool', 'boolean']:
                    df_copy[column] = df_copy[column].astype(bool)
                elif target_type == 'datetime':
                    df_copy[column] = pd.to_datetime(df_copy[column], errors='coerce')
                elif target_type == 'category':
                    df_copy[column] = df_copy[column].astype('category')
                else:
                    df_copy[column] = df_copy[column].astype(target_type)
                
                conversion_results[column] = {"status": "success", "new_type": str(df_copy[column].dtype)}
            except Exception as e:
                conversion_results[column] = {"status": "error", "message": str(e)}
        
        return df_copy, conversion_results
    
    @staticmethod
    def target_encode_column(df: pd.DataFrame, column: str, target: str, smoothing: float = 1.0) -> pd.DataFrame:
        """
        Apply target encoding to a categorical column
        
        Args:
            df: DataFrame containing the data
            column: Column name to encode
            target: Target column name
            smoothing: Smoothing factor to prevent overfitting (default=1.0)
        
        Returns:
            DataFrame with encoded column
        """
        # Calculate global mean of target
        global_mean = df[target].mean()
        
        # Calculate mean target value for each category
        agg = df.groupby(column)[target].agg(['mean', 'count'])
        
        # Apply smoothing formula: (count * mean + smoothing * global_mean) / (count + smoothing)
        smoothed_means = (agg['count'] * agg['mean'] + smoothing * global_mean) / (agg['count'] + smoothing)
        
        # Create a mapping dictionary
        encoding_map = smoothed_means.to_dict()
        
        # Apply encoding
        df_encoded = df.copy()
        df_encoded[f'{column}_encoded'] = df_encoded[column].map(encoding_map)
        
        # Handle unseen categories with global mean
        df_encoded[f'{column}_encoded'].fillna(global_mean, inplace=True)
        
        return df_encoded, encoding_map
    
    @staticmethod
    def apply_preprocessing(df: pd.DataFrame, options: dict) -> pd.DataFrame:
        """Apply preprocessing operations to dataframe"""
        df_copy = df.copy()
        preprocessing_info = {
            "encoding_maps": {},
            "removed_duplicates": 0,
            "dropped_columns": [],
            "constant_features_removed": [],
            "type_conversions": {}
        }
        
        # Remove duplicate rows
        if options.get("remove_duplicates"):
            subset = options.get("duplicate_subset", None)
            keep = options.get("duplicate_keep", "first")
            df_copy, removed_count = DataProcessor.remove_duplicates(df_copy, subset, keep)
            preprocessing_info["removed_duplicates"] = removed_count
        
        # Drop specific columns
        if options.get("drop_columns"):
            columns_to_drop = options.get("columns_to_drop", [])
            df_copy, dropped_cols = DataProcessor.drop_columns(df_copy, columns_to_drop)
            preprocessing_info["dropped_columns"] = dropped_cols
        
        # Handle constant/zero-variance features
        if options.get("remove_constant_features"):
            variance_threshold = options.get("variance_threshold", 0.0)
            df_copy, constant_cols = DataProcessor.handle_constant_features(df_copy, variance_threshold)
            preprocessing_info["constant_features_removed"] = constant_cols
        
        # Data type conversion
        if options.get("convert_types"):
            conversions = options.get("type_conversions", {})
            df_copy, conversion_results = DataProcessor.convert_data_types(df_copy, conversions)
            preprocessing_info["type_conversions"] = conversion_results
        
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
        
        # Target Encoding
        if options.get("apply_target_encoding"):
            target_col = options.get("target_column")
            categorical_cols = options.get("categorical_columns", [])
            smoothing = options.get("smoothing", 1.0)
            
            if target_col and target_col in df_copy.columns:
                for col in categorical_cols:
                    if col in df_copy.columns and col != target_col:
                        # Check if column is categorical or object type
                        if df_copy[col].dtype in ['object', 'category'] or df_copy[col].nunique() < 50:
                            df_copy, encoding_map = DataProcessor.target_encode_column(
                                df_copy, col, target_col, smoothing
                            )
                            preprocessing_info["encoding_maps"][col] = encoding_map
        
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
        
        return df_copy, preprocessing_info
