import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ScatterChart, Scatter, Cell } from 'recharts';
import { toast } from 'sonner';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export const Dashboard = ({ datasetId }) => {
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState(null);
  const [statistics, setStatistics] = useState(null);
  const [correlation, setCorrelation] = useState(null);
  const [aiAnswer, setAiAnswer] = useState('');
  const [question, setQuestion] = useState('');
  const [askingAI, setAskingAI] = useState(false);

  useEffect(() => {
    if (datasetId) {
      fetchData();
    }
  }, [datasetId]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [overviewRes, statsRes, corrRes] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/dataset/${datasetId}/overview`),
        axios.get(`${BACKEND_URL}/api/dataset/${datasetId}/statistics`),
        axios.get(`${BACKEND_URL}/api/dataset/${datasetId}/correlation`),
      ]);

      setOverview(overviewRes.data);
      setStatistics(statsRes.data);
      setCorrelation(corrRes.data);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load dataset information');
    } finally {
      setLoading(false);
    }
  };

  const handleAskQuestion = async () => {
    if (!question.trim()) return;

    setAskingAI(true);
    try {
      const response = await axios.post(`${BACKEND_URL}/api/dataset/question`, {
        dataset_id: datasetId,
        question: question,
      });
      setAiAnswer(response.data.answer);
    } catch (error) {
      console.error('Error asking question:', error);
      toast.error('Failed to get AI response');
    } finally {
      setAskingAI(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-center space-y-4">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="text-gray-600">Loading dataset information...</p>
        </div>
      </div>
    );
  }

  const missingValuesData = overview?.missing_values
    ? Object.entries(overview.missing_values)
        .filter(([_, value]) => value > 0)
        .map(([key, value]) => ({ column: key, missing: value }))
    : [];

  return (
    <div className="space-y-6" data-testid="dashboard">
      {/* Overview Cards */}
      <div className="grid md:grid-cols-4 gap-4">
        <Card className="p-6 bg-gradient-to-br from-blue-50 to-blue-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-blue-600">Total Rows</p>
              <p className="text-3xl font-bold text-blue-900">{overview?.shape?.rows?.toLocaleString()}</p>
            </div>
            <div className="bg-blue-600 p-3 rounded-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-purple-50 to-purple-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-purple-600">Total Columns</p>
              <p className="text-3xl font-bold text-purple-900">{overview?.shape?.columns}</p>
            </div>
            <div className="bg-purple-600 p-3 rounded-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 0v10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-green-50 to-green-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-green-600">Memory Usage</p>
              <p className="text-3xl font-bold text-green-900">{overview?.memory_usage?.toFixed(2)} MB</p>
            </div>
            <div className="bg-green-600 p-3 rounded-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
            </div>
          </div>
        </Card>

        <Card className="p-6 bg-gradient-to-br from-red-50 to-red-100">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-red-600">Duplicates</p>
              <p className="text-3xl font-bold text-red-900">{overview?.duplicate_count}</p>
            </div>
            <div className="bg-red-600 p-3 rounded-lg">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
          </div>
        </Card>
      </div>

      {/* Data Preview */}
      <Card className="p-6 bg-white">
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Data Preview</h3>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                {overview?.columns?.map((col, idx) => (
                  <th key={idx} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {col}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {overview?.head?.map((row, idx) => (
                <tr key={idx} className="hover:bg-gray-50">
                  {overview.columns.map((col, colIdx) => (
                    <td key={colIdx} className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {row[col] !== null && row[col] !== undefined ? String(row[col]) : 'N/A'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Missing Values Chart */}
      {missingValuesData.length > 0 && (
        <Card className="p-6 bg-white">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">Missing Values by Column</h3>
          <div style={{ width: '100%', height: 300 }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={missingValuesData} margin={{ top: 5, right: 30, left: 20, bottom: 80 }}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis 
                  dataKey="column" 
                  angle={-45} 
                  textAnchor="end" 
                  height={100}
                  interval={0}
                />
                <YAxis />
                <Tooltip />
                <Legend />
                <Bar dataKey="missing" fill="#ef4444" name="Missing Values" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}

      {/* AI Question Section */}
      <Card className="p-6 bg-gradient-to-br from-indigo-50 to-purple-50">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center space-x-2">
          <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          <span>Ask AI About Your Data</span>
        </h3>
        <div className="space-y-4">
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask any question about your dataset... (e.g., 'What are the main patterns in this data?')"
            className="w-full p-4 border border-gray-300 rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
            rows={3}
            data-testid="ai-question-input"
          />
          <Button
            onClick={handleAskQuestion}
            disabled={askingAI || !question.trim()}
            className="bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700"
            data-testid="ask-ai-btn"
          >
            {askingAI ? 'Thinking...' : 'Ask AI'}
          </Button>
          {aiAnswer && (
            <div className="mt-4 p-4 bg-white rounded-lg border border-purple-200" data-testid="ai-answer">
              <p className="text-sm font-medium text-purple-900 mb-2">AI Response:</p>
              <p className="text-gray-700 whitespace-pre-wrap">{aiAnswer}</p>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};