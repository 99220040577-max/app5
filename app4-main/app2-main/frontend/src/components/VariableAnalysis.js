import React, { useState } from 'react';
import axios from 'axios';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, LineChart, Line } from 'recharts';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export const VariableAnalysis = ({ datasetId }) => {
  const [selectedVariable, setSelectedVariable] = useState('');
  const [analysis, setAnalysis] = useState(null);
  const [loading, setLoading] = useState(false);
  const [columns, setColumns] = useState([]);

  React.useEffect(() => {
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

  const handleAnalyze = async () => {
    if (!selectedVariable) return;

    setLoading(true);
    try {
      const response = await axios.get(
        `${BACKEND_URL}/api/dataset/${datasetId}/variable/${selectedVariable}`
      );
      setAnalysis(response.data);
    } catch (error) {
      console.error('Error analyzing variable:', error);
      toast.error('Failed to analyze variable');
    } finally {
      setLoading(false);
    }
  };

  const distributionData = analysis?.distribution?.values
    ? analysis.distribution.values.slice(0, 100).map((value, idx) => ({
        index: idx,
        value: value,
      }))
    : [];

  const correlationData = analysis?.correlations
    ? Object.entries(analysis.correlations)
        .map(([key, value]) => ({ variable: key, correlation: value }))
        .sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation))
        .slice(0, 10)
    : [];

  return (
    <div className="space-y-6" data-testid="variable-analysis">
      {/* Variable Selection */}
      <Card className="p-6 bg-white">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Select Variable to Analyze</h3>
        <div className="flex items-center space-x-4">
          <Select value={selectedVariable} onValueChange={setSelectedVariable}>
            <SelectTrigger className="w-full max-w-md" data-testid="variable-select">
              <SelectValue placeholder="Choose a variable..." />
            </SelectTrigger>
            <SelectContent>
              {columns.map((col) => (
                <SelectItem key={col} value={col}>
                  {col}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            onClick={handleAnalyze}
            disabled={!selectedVariable || loading}
            className="bg-blue-600 hover:bg-blue-700"
            data-testid="analyze-variable-btn"
          >
            {loading ? 'Analyzing...' : 'Analyze'}
          </Button>
        </div>
      </Card>

      {analysis && (
        <>
          {/* Basic Stats */}
          <div className="grid md:grid-cols-4 gap-4">
            <Card className="p-6 bg-white">
              <p className="text-sm font-medium text-gray-600">Data Type</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">{analysis.dtype}</p>
            </Card>
            <Card className="p-6 bg-white">
              <p className="text-sm font-medium text-gray-600">Unique Values</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">{analysis.unique_count}</p>
            </Card>
            <Card className="p-6 bg-white">
              <p className="text-sm font-medium text-gray-600">Missing Values</p>
              <p className="text-2xl font-bold text-gray-900 mt-2">
                {analysis.missing_count} ({analysis.missing_percentage?.toFixed(2)}%)
              </p>
            </Card>
            {analysis.statistics && (
              <Card className="p-6 bg-white">
                <p className="text-sm font-medium text-gray-600">Mean</p>
                <p className="text-2xl font-bold text-gray-900 mt-2">
                  {analysis.statistics.mean?.toFixed(2)}
                </p>
              </Card>
            )}
          </div>

          {/* Detailed Statistics */}
          {analysis.statistics && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Statistical Summary</h3>
              <div className="grid md:grid-cols-3 gap-6">
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Minimum:</span>
                    <span className="font-semibold">{analysis.statistics.min?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Q1 (25%):</span>
                    <span className="font-semibold">{analysis.statistics.q1?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Median:</span>
                    <span className="font-semibold">{analysis.statistics.median?.toFixed(4)}</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Q3 (75%):</span>
                    <span className="font-semibold">{analysis.statistics.q3?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Maximum:</span>
                    <span className="font-semibold">{analysis.statistics.max?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Std Dev:</span>
                    <span className="font-semibold">{analysis.statistics.std?.toFixed(4)}</span>
                  </div>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Skewness:</span>
                    <span className="font-semibold">{analysis.statistics.skewness?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Kurtosis:</span>
                    <span className="font-semibold">{analysis.statistics.kurtosis?.toFixed(4)}</span>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Outliers Info */}
          {analysis.outliers && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Outlier Detection</h3>
              <div className="grid md:grid-cols-2 gap-6">
                <div>
                  <p className="text-sm text-gray-600 mb-2">Outlier Count</p>
                  <p className="text-3xl font-bold text-red-600">
                    {analysis.outliers.count} ({analysis.outliers.percentage?.toFixed(2)}%)
                  </p>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Lower Bound:</span>
                    <span className="font-semibold">{analysis.outliers.lower_bound?.toFixed(4)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Upper Bound:</span>
                    <span className="font-semibold">{analysis.outliers.upper_bound?.toFixed(4)}</span>
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* Distribution Chart */}
          {distributionData.length > 0 && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Value Distribution</h3>
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={distributionData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="index" />
                  <YAxis />
                  <Tooltip />
                  <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Correlation with Other Variables */}
          {correlationData.length > 0 && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Correlation with Other Variables</h3>
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={correlationData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="variable" angle={-45} textAnchor="end" height={100} />
                  <YAxis domain={[-1, 1]} />
                  <Tooltip />
                  <Bar dataKey="correlation" fill="#8b5cf6" />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          )}

          {/* Categorical Analysis */}
          {analysis.top_values && (
            <Card className="p-6 bg-white">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Top Values</h3>
              <div className="space-y-2">
                {Object.entries(analysis.top_values).map(([key, value]) => (
                  <div key={key} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <span className="font-medium text-gray-900">{key}</span>
                    <span className="text-gray-600">{value} occurrences</span>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}
    </div>
  );
};