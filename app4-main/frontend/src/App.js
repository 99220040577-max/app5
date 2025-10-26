import React, { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { Dashboard } from './components/Dashboard';
import { VariableAnalysis } from './components/VariableAnalysis';
import { ModelTraining } from './components/ModelTraining';
import { Preprocessing } from './components/Preprocessing';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Card } from './components/ui/card';
import './App.css';

function App() {
  const [datasetId, setDatasetId] = useState(null);
  const [datasetInfo, setDatasetInfo] = useState(null);

  const handleDatasetUpload = (id, info) => {
    setDatasetId(id);
    setDatasetInfo(info);
  };

  const handlePreprocessingComplete = (newDatasetId, info) => {
    setDatasetId(newDatasetId);
    setDatasetInfo({
      filename: info.message,
      shape: info.shape
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-purple-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
                <svg className="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">AI Data Science Assistant</h1>
                <p className="text-sm text-gray-500">Powered by Gemini AI</p>
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {!datasetId ? (
          <div className="space-y-6">
            {/* Welcome Section */}
            <Card className="p-8 bg-white">
              <div className="text-center space-y-4">
                <h2 className="text-3xl font-bold text-gray-900">
                  Welcome to Your Data Science Journey 🚀
                </h2>
                <p className="text-lg text-gray-600 max-w-2xl mx-auto">
                  Upload your CSV dataset and unlock powerful insights with AI-powered analysis,
                  visualizations, and machine learning models.
                </p>
              </div>
            </Card>

            {/* Upload Component */}
            <FileUpload onUploadSuccess={handleDatasetUpload} />

            {/* Features Grid */}
            <div className="grid md:grid-cols-3 gap-6 mt-8">
              <Card className="p-6 bg-white hover:shadow-lg transition-shadow">
                <div className="flex items-center space-x-3 mb-3">
                  <div className="bg-blue-100 p-2 rounded-lg">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">EDA & Visualization</h3>
                </div>
                <p className="text-gray-600">Automated exploratory data analysis with interactive charts and insights</p>
              </Card>

              <Card className="p-6 bg-white hover:shadow-lg transition-shadow">
                <div className="flex items-center space-x-3 mb-3">
                  <div className="bg-purple-100 p-2 rounded-lg">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">AI-Powered Insights</h3>
                </div>
                <p className="text-gray-600">Ask questions about your data and get intelligent answers</p>
              </Card>

              <Card className="p-6 bg-white hover:shadow-lg transition-shadow">
                <div className="flex items-center space-x-3 mb-3">
                  <div className="bg-green-100 p-2 rounded-lg">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-semibold text-gray-900">ML Model Training</h3>
                </div>
                <p className="text-gray-600">Train and compare multiple machine learning models with ease</p>
              </Card>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Dataset Info Card */}
            <Card className="p-6 bg-white">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Current Dataset</h3>
                  <p className="text-sm text-gray-500 mt-1">
                    {datasetInfo?.filename} - {datasetInfo?.shape?.rows} rows × {datasetInfo?.shape?.columns} columns
                  </p>
                </div>
                <button
                  onClick={() => {
                    setDatasetId(null);
                    setDatasetInfo(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition-colors"
                  data-testid="upload-new-dataset-btn"
                >
                  Upload New Dataset
                </button>
              </div>
            </Card>

            {/* Main Tabs */}
            <Tabs defaultValue="preprocessing" className="w-full">
              <TabsList className="grid w-full grid-cols-4 bg-white p-1 rounded-lg shadow-sm">
                <TabsTrigger value="preprocessing" data-testid="preprocessing-tab">Preprocessing</TabsTrigger>
                <TabsTrigger value="dashboard" data-testid="dashboard-tab">Dashboard & EDA</TabsTrigger>
                <TabsTrigger value="variable" data-testid="variable-tab">Variable Analysis</TabsTrigger>
                <TabsTrigger value="model" data-testid="model-tab">ML Models</TabsTrigger>
              </TabsList>

              <TabsContent value="preprocessing" className="mt-6">
                <Preprocessing datasetId={datasetId} onPreprocessingComplete={handlePreprocessingComplete} />
              </TabsContent>

              <TabsContent value="dashboard" className="mt-6">
                <Dashboard datasetId={datasetId} />
              </TabsContent>

              <TabsContent value="variable" className="mt-6">
                <VariableAnalysis datasetId={datasetId} />
              </TabsContent>

              <TabsContent value="model" className="mt-6">
                <ModelTraining datasetId={datasetId} />
              </TabsContent>
            </Tabs>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <p className="text-center text-gray-500 text-sm">
            Made with ❤️ for Data Scientists | Powered by AI
          </p>
        </div>
      </footer>
    </div>
  );
}

export default App;