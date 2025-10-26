import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split, GridSearchCV, cross_val_score
from sklearn.linear_model import LinearRegression
from sklearn.ensemble import RandomForestRegressor, GradientBoostingRegressor
from sklearn.svm import SVR
from sklearn.metrics import mean_squared_error, r2_score, mean_absolute_error
import pickle
from typing import Dict, Any
import json

class MLTrainer:
    """Handles machine learning model training and evaluation"""
    
    MODELS = {
        "Linear Regression": LinearRegression(),
        "Random Forest": RandomForestRegressor(random_state=42),
        "Gradient Boosting": GradientBoostingRegressor(random_state=42),
        "Support Vector Regression": SVR()
    }
    
    PARAM_GRIDS = {
        "Linear Regression": {},
        "Random Forest": {
            'n_estimators': [50, 100],
            'max_depth': [10, 20, None],
            'min_samples_split': [2, 5]
        },
        "Gradient Boosting": {
            'n_estimators': [50, 100],
            'learning_rate': [0.01, 0.1],
            'max_depth': [3, 5]
        },
        "Support Vector Regression": {
            'C': [0.1, 1, 10],
            'kernel': ['linear', 'rbf']
        }
    }
    
    @staticmethod
    def train_model(
        df: pd.DataFrame,
        feature_cols: list,
        target_col: str,
        model_name: str,
        test_size: float = 0.2,
        perform_cv: bool = False,
        tune_hyperparameters: bool = False
    ) -> Dict[str, Any]:
        """Train a machine learning model"""
        
        # Prepare data
        if target_col not in df.columns:
            return {"error": f"Target column '{target_col}' not found"}
        
        if not all(col in df.columns for col in feature_cols):
            return {"error": "Some feature columns not found"}
        
        # Remove rows with missing values in selected columns
        df_clean = df[feature_cols + [target_col]].dropna()
        
        if len(df_clean) < 10:
            return {"error": "Insufficient data after removing missing values"}
        
        X = df_clean[feature_cols]
        y = df_clean[target_col]
        
        # Split data
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=42
        )
        
        # Initialize model
        if model_name not in MLTrainer.MODELS:
            return {"error": f"Unknown model: {model_name}"}
        
        model = MLTrainer.MODELS[model_name]
        
        # Hyperparameter tuning
        if tune_hyperparameters and MLTrainer.PARAM_GRIDS[model_name]:
            grid_search = GridSearchCV(
                model,
                MLTrainer.PARAM_GRIDS[model_name],
                cv=5,
                scoring='neg_mean_squared_error',
                n_jobs=-1
            )
            grid_search.fit(X_train, y_train)
            model = grid_search.best_estimator_
            best_params = grid_search.best_params_
        else:
            model.fit(X_train, y_train)
            best_params = {}
        
        # Make predictions
        y_pred_train = model.predict(X_train)
        y_pred_test = model.predict(X_test)
        
        # Calculate metrics
        metrics = {
            "train": {
                "rmse": float(np.sqrt(mean_squared_error(y_train, y_pred_train))),
                "mae": float(mean_absolute_error(y_train, y_pred_train)),
                "r2": float(r2_score(y_train, y_pred_train))
            },
            "test": {
                "rmse": float(np.sqrt(mean_squared_error(y_test, y_pred_test))),
                "mae": float(mean_absolute_error(y_test, y_pred_test)),
                "r2": float(r2_score(y_test, y_pred_test))
            }
        }
        
        # Cross-validation
        if perform_cv:
            cv_scores = cross_val_score(
                model, X, y, cv=5, scoring='neg_mean_squared_error'
            )
            metrics["cv_rmse"] = float(np.sqrt(-cv_scores.mean()))
            metrics["cv_rmse_std"] = float(np.sqrt(cv_scores.std()))
        
        # Feature importance (if available)
        feature_importance = {}
        if hasattr(model, 'feature_importances_'):
            importance = model.feature_importances_
            feature_importance = dict(zip(feature_cols, [float(x) for x in importance]))
        elif hasattr(model, 'coef_'):
            importance = model.coef_
            feature_importance = dict(zip(feature_cols, [float(x) for x in importance]))
        
        # Predictions for visualization
        predictions = {
            "actual": y_test.tolist()[:100],  # Limit to 100 points
            "predicted": y_pred_test.tolist()[:100]
        }
        
        result = {
            "model_name": model_name,
            "metrics": metrics,
            "best_params": best_params,
            "feature_importance": feature_importance,
            "predictions": predictions,
            "data_info": {
                "total_samples": len(df_clean),
                "train_samples": len(X_train),
                "test_samples": len(X_test),
                "features": feature_cols,
                "target": target_col
            }
        }
        
        return result
    
    @staticmethod
    def compare_models(
        df: pd.DataFrame,
        feature_cols: list,
        target_col: str,
        test_size: float = 0.2
    ) -> Dict[str, Any]:
        """Compare all available models"""
        
        # Prepare data
        df_clean = df[feature_cols + [target_col]].dropna()
        X = df_clean[feature_cols]
        y = df_clean[target_col]
        
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=test_size, random_state=42
        )
        
        results = {}
        
        for model_name, model in MLTrainer.MODELS.items():
            try:
                # Train model
                model.fit(X_train, y_train)
                
                # Predictions
                y_pred = model.predict(X_test)
                
                # Metrics
                results[model_name] = {
                    "rmse": float(np.sqrt(mean_squared_error(y_test, y_pred))),
                    "mae": float(mean_absolute_error(y_test, y_pred)),
                    "r2": float(r2_score(y_test, y_pred))
                }
            except Exception as e:
                results[model_name] = {"error": str(e)}
        
        return results
    
    @staticmethod
    def save_model(model, filepath: str) -> bool:
        """Save trained model to file"""
        try:
            with open(filepath, 'wb') as f:
                pickle.dump(model, f)
            return True
        except Exception as e:
            print(f"Error saving model: {e}")
            return False
    
    @staticmethod
    def load_model(filepath: str):
        """Load trained model from file"""
        try:
            with open(filepath, 'rb') as f:
                model = pickle.load(f)
            return model
        except Exception as e:
            print(f"Error loading model: {e}")
            return None
