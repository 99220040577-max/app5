import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Checkbox } from './ui/checkbox';
import { Label } from './ui/label';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter } from 'recharts';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

const MODELS = [
  'Linear Regression',
  'Random Forest',
  'Gradient Boosting',
  'Support Vector Regression',
];

export const ModelTraining = ({ datasetId }) => {
  const [columns, setColumns] = useState([]);
  const [featureCols, setFeatureCols] = useState([]);
  const [targetCol, setTargetCol] = useState('');
  const [modelName, setModelName] = useState('Linear Regression');
  const [performCV, setPerformCV] = useState(false);
  const [tuneHyperparameters, setTuneHyperparameters] = useState(false);
  const [training, setTraining] = useState(false);
  const [trainingResult, setTrainingResult] = useState(null);
  const [compareResults, setCompareResults] = useState(null);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    if (datasetId) {
      fetchColumns();
    }
  }, [datasetId]);

  const fetchColumns = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/dataset/${datasetId}/overview`);
      setColumns(response.data.columns || []);
    } catch (error) {
      console.error('Error fetching columns:', error);
    }
  };

  const handleTrain = async () => {
    if (!targetCol || featureCols.length === 0) {
      toast.error('Please select features and target column');
      return;
    }

    setTraining(true);
    try {
      const response = await axios.post(`${BACKEND_URL}/api/model/train`, {
        dataset_id: datasetId,
        feature_cols: featureCols,
        target_col: targetCol,
        model_name: modelName,
        perform_cv: performCV,
        tune_hyperparameters: tuneHyperparameters,
      });

      setTrainingResult(response.data);
      toast.success('Model trained successfully! 🎉');
    } catch (error) {
      console.error('Training error:', error);
      toast.error('Failed to train model');
    } finally {
      setTraining(false);
    }
  };

  const handleCompare = async () => {
    if (!targetCol || featureCols.length === 0) {
      toast.error('Please select features and target column');
      return;
    }

    setComparing(true);
    try {
      const response = await axios.post(`${BACKEND_URL}/api/model/compare`, {
        dataset_id: datasetId,
        feature_cols: featureCols,
        target_col: targetCol,
      });

      setCompareResults(response.data);
      toast.success('Models compared successfully!');
    } catch (error) {
      console.error('Comparison error:', error);
      toast.error('Failed to compare models');
    } finally {
      setComparing(false);
    }
  };

  const toggleFeature = (col) => {
    setFeatureCols((prev) =>
      prev.includes(col) ? prev.filter((c) => c !== col) : [...prev, col]
    );
  };

  const predictionData = trainingResult?.predictions
    ? trainingResult.predictions.actual.map((actual, idx) => ({
        actual,
        predicted: trainingResult.predictions.predicted[idx],
      }))
    : [];

  const featureImportanceData = trainingResult?.feature_importance
    ? Object.entries(trainingResult.feature_importance)
        .map(([key, value]) => ({ feature: key, importance: value }))
        .sort((a, b) => b.importance - a.importance)
    : [];

  const comparisonData = compareResults
    ? Object.entries(compareResults)
        .filter(([_, value]) => !value.error)
        .map(([key, value]) => ({ model: key, rmse: value.rmse, r2: value.r2 }))
    : [];

  return (
    <div className="space-y-6" data-testid="model-training">
      {/* Configuration */}
      <Card className="p-6 bg-white">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Model Configuration</h3>
        <div className="space-y-6">
          {/* Feature Selection */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Feature Columns</Label>
            <div className="grid md:grid-cols-3 gap-3 max-h-60 overflow-y-auto p-4 bg-gray-50 rounded-lg">
              {columns.map((col) => (
                <div key={col} className="flex items-center space-x-2">
                  <Checkbox
                    id={`feature-${col}`}
                    checked={featureCols.includes(col)}
                    onCheckedChange={() => toggleFeature(col)}
                    data-testid={`feature-checkbox-${col}`}
                  />
                  <label
                    htmlFor={`feature-${col}`}
                    className="text-sm text-gray-700 cursor-pointer"
                  >
                    {col}
                  </label>
                </div>
              ))}
            </div>
            <p className="text-sm text-gray-500 mt-2">{featureCols.length} features selected</p>
          </div>

          {/* Target Column */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Target Column</Label>
            <Select value={targetCol} onValueChange={setTargetCol}>
              <SelectTrigger className="w-full" data-testid="target-select">
                <SelectValue placeholder="Select target column..." />
              </SelectTrigger>
              <SelectContent>
                {columns.map((col) => (
                  <SelectItem key={col} value={col}>
                    {col}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Model Selection */}
          <div>
            <Label className="text-sm font-medium text-gray-700 mb-2 block">Model Type</Label>
            <Select value={modelName} onValueChange={setModelName}>
              <SelectTrigger className="w-full" data-testid="model-select">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {MODELS.map((model) => (
                  <SelectItem key={model} value={model}>
                    {model}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Options */}
          <div className="space-y-3">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="cv"
                checked={performCV}
                onCheckedChange={setPerformCV}
                data-testid="cv-checkbox"
              />
              <label htmlFor="cv" className="text-sm text-gray-700 cursor-pointer">
                Perform Cross-Validation (5-fold)
              </label>
            </div>
            <div className="flex items-center space-x-2">
              <Checkbox
                id="tune"
                checked={tuneHyperparameters}
                onCheckedChange={setTuneHyperparameters}
                data-testid="tune-checkbox"
              />
              <label htmlFor="tune" className="text-sm text-gray-700 cursor-pointer">
                Tune Hyperparameters (Grid Search)
              </label>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex space-x-4">
            <Button
              onClick={handleTrain}
              disabled={training || !targetCol || featureCols.length === 0}
              className="bg-green-600 hover:bg-green-700 flex-1"
              data-testid="train-model-btn"
            >
              {training ? 'Training...' : 'Train Model'}
            </Button>
            <Button
              onClick={handleCompare}
              disabled={comparing || !targetCol || featureCols.length === 0}
              className="bg-purple-600 hover:bg-purple-700 flex-1"
              data-testid="compare-models-btn"
            >
              {comparing ? 'Comparing...' : 'Compare All Models'}
            </Button>
          </div>
        </div>
      </Card>

      {/* Training Results */}
      {trainingResult && (
        <>
          {/* Metrics */}
          <div className="grid md:grid-cols-3 gap-4">
            <Card className="p-6 bg-gradient-to-br from-green-50 to-green-100">
              <p className="text-sm font-medium text-green-600">Test RMSE</p>
              <p className="text-3xl font-bold text-green-900 mt-2">
                {trainingResult.metrics.test.rmse.toFixed(4)}
              </p>
            </Card>
            <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100">
              <p className="text-sm font-medium text-blue-600">Test R² Score</p>
              <p className="text-3xl font-bold text-blue-900 mt-2">
                {trainingResult.metrics.test.r2.toFixed(4)}
              </p>
            </Card>
            <Card className="p-6 bg-gradient-to-br from-purple-50 to-purple-100">
              <p className="text-sm font-medium text-purple-600">Test MAE</p>
              <p className="text-3xl font-bold text-purple-900 mt-2">
                {trainingResult.metrics.test.mae.toFixed(4)}
              </p>
            </Card>
          </div>

          {/* Predictions Scatter Plot */}
          <Card className="p-6 bg-white">
            <h3 className="text-lg font-semibold text-gray-900 mb-4">Actual vs Predicted</h3>
            <div style={{ width: '100%', height: 400 }}>
              <ResponsiveContainer width="100%" height="100%">
                <ScatterChart margin={{ top: 20, right: 30, bottom: 20, left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis 
                    dataKey="actual" 
                    name="Actual" 
                    label={{ value: 'Actual Values', position: 'insideBottom', offset: -10 }} 
                    type="number"
                  />
                  <YAxis 
                    dataKey="predicted" 
                    name="Predicted" 
                    label={{ value: 'Predicted Values', angle: -90, position: 'insideLeft' }}
                    type="number"
                  />
                  <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                  <Legend />
                  <Scatter name="Predictions" data={predictionData} fill="#3b82f6" />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </Card>

          {/* Feature Importance */}
          {featureImportanceData.length > 0 && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Feature Importance</h3>
              <div style={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={featureImportanceData} margin={{ top: 5, right: 30, left: 20, bottom: 80 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis 
                      dataKey="feature" 
                      angle={-45} 
                      textAnchor="end" 
                      height={100}
                      interval={0}
                    />
                    <YAxis label={{ value: 'Importance', angle: -90, position: 'insideLeft' }} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="importance" fill="#10b981" name="Feature Importance" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}
        </>
      )}

      {/* Model Comparison */}
      {comparisonData.length > 0 && (
        <Card className="p-6 bg-white">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Model Comparison</h3>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={comparisonData} margin={{ top: 5, right: 30, left: 20, bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="model" 
                  angle={-45} 
                  textAnchor="end" 
                  height={100}
                  interval={0}
                />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="rmse" fill="#ef4444" name="RMSE" />
                <Bar dataKey="r2" fill="#3b82f6" name="R² Score" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
    </div>
  );
};