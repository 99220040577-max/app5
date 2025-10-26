import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { Card } from './ui/card';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { Label } from './ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/select';
import { Input } from './ui/input';
import { toast } from 'sonner';
import { Loader2, CheckCircle, AlertCircle } from 'lucide-react';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;

export const Preprocessing = ({ datasetId, onPreprocessingComplete }) => {
  const [loading, setLoading] = useState(false);
  const [columnsInfo, setColumnsInfo] = useState(null);
  const [processing, setProcessing] = useState(false);
  
  // Preprocessing options state
  const [options, setOptions] = useState({
    // Data Cleaning
    remove_duplicates: false,
    duplicate_keep: 'first',
    drop_columns: false,
    columns_to_drop: [],
    remove_constant_features: false,
    variance_threshold: 0.0,
    convert_types: false,
    type_conversions: {},
    
    // Target Encoding
    apply_target_encoding: false,
    target_column: '',
    categorical_columns: [],
    smoothing: 1.0,
    
    // Missing Values
    handle_missing: false,
    missing_method: 'mean',
    
    // Outliers
    remove_outliers: false,
    
    // Scaling
    scale_features: false,
  });

  const [selectedColumnsForDrop, setSelectedColumnsForDrop] = useState([]);
  const [selectedCategoricalCols, setSelectedCategoricalCols] = useState([]);
  const [typeConversionPairs, setTypeConversionPairs] = useState([]);

  useEffect(() => {
    if (datasetId) {
      fetchColumnsInfo();
    }
  }, [datasetId]);

  const fetchColumnsInfo = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${BACKEND_URL}/api/dataset/${datasetId}/columns-info`);
      setColumnsInfo(response.data);
    } catch (error) {
      console.error('Error fetching columns info:', error);
      toast.error('Failed to load column information');
    } finally {
      setLoading(false);
    }
  };

  const handlePreprocess = async () => {
    setProcessing(true);
    try {
      // Prepare options with selected columns
      const preprocessingOptions = {
        dataset_id: datasetId,
        ...options,
        columns_to_drop: selectedColumnsForDrop,
        categorical_columns: selectedCategoricalCols,
        type_conversions: typeConversionPairs.reduce((acc, pair) => {
          if (pair.column && pair.type) {
            acc[pair.column] = pair.type;
          }
          return acc;
        }, {}),
      };

      const response = await axios.post(
        `${BACKEND_URL}/api/dataset/preprocess`,
        preprocessingOptions
      );

      toast.success('Preprocessing completed successfully!');
      
      // Show preprocessing results
      const info = response.data.preprocessing_info;
      let resultMessage = 'Preprocessing Results:\n';
      
      if (info.removed_duplicates > 0) {
        resultMessage += `\n✓ Removed ${info.removed_duplicates} duplicate rows`;
      }
      if (info.dropped_columns?.length > 0) {
        resultMessage += `\n✓ Dropped columns: ${info.dropped_columns.join(', ')}`;
      }
      if (info.constant_features_removed?.length > 0) {
        resultMessage += `\n✓ Removed constant features: ${info.constant_features_removed.join(', ')}`;
      }
      if (Object.keys(info.encoding_maps || {}).length > 0) {
        resultMessage += `\n✓ Applied target encoding to ${Object.keys(info.encoding_maps).length} columns`;
      }
      
      console.log(resultMessage);
      
      // Notify parent component about new dataset
      if (onPreprocessingComplete) {
        onPreprocessingComplete(response.data.dataset_id, response.data);
      }
    } catch (error) {
      console.error('Error preprocessing data:', error);
      toast.error(error.response?.data?.detail || 'Failed to preprocess data');
    } finally {
      setProcessing(false);
    }
  };

  const toggleColumnForDrop = (columnName) => {
    setSelectedColumnsForDrop(prev => 
      prev.includes(columnName) 
        ? prev.filter(c => c !== columnName)
        : [...prev, columnName]
    );
  };

  const toggleCategoricalColumn = (columnName) => {
    setSelectedCategoricalCols(prev => 
      prev.includes(columnName) 
        ? prev.filter(c => c !== columnName)
        : [...prev, columnName]
    );
  };

  const addTypeConversionPair = () => {
    setTypeConversionPairs([...typeConversionPairs, { column: '', type: '' }]);
  };

  const updateTypeConversionPair = (index, field, value) => {
    const newPairs = [...typeConversionPairs];
    newPairs[index][field] = value;
    setTypeConversionPairs(newPairs);
  };

  const removeTypeConversionPair = (index) => {
    setTypeConversionPairs(typeConversionPairs.filter((_, i) => i !== index));
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center p-12" data-testid="preprocessing-loading">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }

  const allColumns = [
    ...(columnsInfo?.categorical_columns || []).map(c => c.name),
    ...(columnsInfo?.numerical_columns || []).map(c => c.name)
  ];

  return (
    <div className="space-y-6" data-testid="preprocessing-container">
      {/* Header */}
      <Card className="p-6 bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="flex items-center space-x-3">
          <div className="bg-blue-600 p-3 rounded-lg">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4" />
            </svg>
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Data Preprocessing</h2>
            <p className="text-sm text-gray-600">Clean and transform your data for better analysis</p>
          </div>
        </div>
      </Card>

      {/* Data Cleaning Section */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <span className="bg-blue-100 text-blue-600 px-3 py-1 rounded-full text-sm mr-3">1</span>
          Data Cleaning
        </h3>

        <div className="space-y-6">
          {/* Remove Duplicates */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="remove-duplicates"
                  checked={options.remove_duplicates}
                  onCheckedChange={(checked) => setOptions({ ...options, remove_duplicates: checked })}
                  data-testid="remove-duplicates-switch"
                />
                <Label htmlFor="remove-duplicates" className="font-medium text-gray-900">
                  Remove Duplicate Rows
                </Label>
              </div>
              <p className="text-sm text-gray-600 mt-2 ml-11">
                Eliminate duplicate entries to ensure data uniqueness
              </p>
              {options.remove_duplicates && (
                <div className="ml-11 mt-3">
                  <Label className="text-sm">Keep which duplicate?</Label>
                  <Select
                    value={options.duplicate_keep}
                    onValueChange={(value) => setOptions({ ...options, duplicate_keep: value })}
                  >
                    <SelectTrigger className="w-48 mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="first">First occurrence</SelectItem>
                      <SelectItem value="last">Last occurrence</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Drop Columns */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="drop-columns"
                  checked={options.drop_columns}
                  onCheckedChange={(checked) => setOptions({ ...options, drop_columns: checked })}
                  data-testid="drop-columns-switch"
                />
                <Label htmlFor="drop-columns" className="font-medium text-gray-900">
                  Drop Specific Columns
                </Label>
              </div>
              <p className="text-sm text-gray-600 mt-2 ml-11">
                Remove unnecessary columns from your dataset
              </p>
              {options.drop_columns && (
                <div className="ml-11 mt-3 space-y-2">
                  <Label className="text-sm">Select columns to drop:</Label>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 border rounded">
                    {allColumns.map(col => (
                      <label key={col} className="flex items-center space-x-2 text-sm">
                        <input
                          type="checkbox"
                          checked={selectedColumnsForDrop.includes(col)}
                          onChange={() => toggleColumnForDrop(col)}
                          className="rounded"
                        />
                        <span>{col}</span>
                      </label>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500">
                    Selected: {selectedColumnsForDrop.length} column(s)
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Remove Constant Features */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="remove-constant"
                  checked={options.remove_constant_features}
                  onCheckedChange={(checked) => setOptions({ ...options, remove_constant_features: checked })}
                  data-testid="remove-constant-switch"
                />
                <Label htmlFor="remove-constant" className="font-medium text-gray-900">
                  Remove Constant/Zero-Variance Features
                </Label>
              </div>
              <p className="text-sm text-gray-600 mt-2 ml-11">
                Remove features with constant values (no variance)
              </p>
              {options.remove_constant_features && (
                <div className="ml-11 mt-3">
                  <Label className="text-sm">Variance Threshold</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={options.variance_threshold}
                    onChange={(e) => setOptions({ ...options, variance_threshold: parseFloat(e.target.value) })}
                    className="w-32 mt-1"
                    placeholder="0.0"
                  />
                  <p className="text-xs text-gray-500 mt-1">Features with variance below this will be removed</p>
                </div>
              )}
            </div>
          </div>

          {/* Data Type Conversion */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="convert-types"
                  checked={options.convert_types}
                  onCheckedChange={(checked) => setOptions({ ...options, convert_types: checked })}
                  data-testid="convert-types-switch"
                />
                <Label htmlFor="convert-types" className="font-medium text-gray-900">
                  Convert Data Types
                </Label>
              </div>
              <p className="text-sm text-gray-600 mt-2 ml-11">
                Change column data types for proper analysis
              </p>
              {options.convert_types && (
                <div className="ml-11 mt-3 space-y-3">
                  {typeConversionPairs.map((pair, index) => (
                    <div key={index} className="flex items-center space-x-2">
                      <Select
                        value={pair.column}
                        onValueChange={(value) => updateTypeConversionPair(index, 'column', value)}
                      >
                        <SelectTrigger className="w-48">
                          <SelectValue placeholder="Select column" />
                        </SelectTrigger>
                        <SelectContent>
                          {allColumns.map(col => (
                            <SelectItem key={col} value={col}>{col}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      
                      <span className="text-gray-500">→</span>
                      
                      <Select
                        value={pair.type}
                        onValueChange={(value) => updateTypeConversionPair(index, 'type', value)}
                      >
                        <SelectTrigger className="w-32">
                          <SelectValue placeholder="Type" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="int">Integer</SelectItem>
                          <SelectItem value="float">Float</SelectItem>
                          <SelectItem value="str">String</SelectItem>
                          <SelectItem value="bool">Boolean</SelectItem>
                          <SelectItem value="datetime">DateTime</SelectItem>
                          <SelectItem value="category">Category</SelectItem>
                        </SelectContent>
                      </Select>
                      
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => removeTypeConversionPair(index)}
                        className="text-red-600 hover:text-red-700"
                      >
                        Remove
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={addTypeConversionPair}
                    className="mt-2"
                  >
                    + Add Conversion
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Target Encoding Section */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <span className="bg-purple-100 text-purple-600 px-3 py-1 rounded-full text-sm mr-3">2</span>
          Target Encoding
        </h3>

        <div className="space-y-6">
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="target-encoding"
                  checked={options.apply_target_encoding}
                  onCheckedChange={(checked) => setOptions({ ...options, apply_target_encoding: checked })}
                  data-testid="target-encoding-switch"
                />
                <Label htmlFor="target-encoding" className="font-medium text-gray-900">
                  Apply Target Encoding
                </Label>
              </div>
              <p className="text-sm text-gray-600 mt-2 ml-11">
                Encode categorical variables using target variable statistics
              </p>
              
              {options.apply_target_encoding && (
                <div className="ml-11 mt-4 space-y-4">
                  {/* Target Column Selection */}
                  <div>
                    <Label className="text-sm">Target Column (Numeric)</Label>
                    <Select
                      value={options.target_column}
                      onValueChange={(value) => setOptions({ ...options, target_column: value })}
                    >
                      <SelectTrigger className="w-64 mt-1" data-testid="target-column-select">
                        <SelectValue placeholder="Select target column" />
                      </SelectTrigger>
                      <SelectContent>
                        {columnsInfo?.numerical_columns?.map(col => (
                          <SelectItem key={col.name} value={col.name}>
                            {col.name} ({col.dtype})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Categorical Columns Selection */}
                  <div>
                    <Label className="text-sm">Categorical Columns to Encode</Label>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-40 overflow-y-auto p-2 border rounded mt-1">
                      {columnsInfo?.categorical_columns?.map(col => (
                        <label key={col.name} className="flex items-center space-x-2 text-sm">
                          <input
                            type="checkbox"
                            checked={selectedCategoricalCols.includes(col.name)}
                            onChange={() => toggleCategoricalColumn(col.name)}
                            className="rounded"
                          />
                          <span>{col.name} ({col.unique_count} unique)</span>
                        </label>
                      ))}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Selected: {selectedCategoricalCols.length} column(s)
                    </p>
                  </div>

                  {/* Smoothing Factor */}
                  <div>
                    <Label className="text-sm">Smoothing Factor</Label>
                    <Input
                      type="number"
                      step="0.1"
                      value={options.smoothing}
                      onChange={(e) => setOptions({ ...options, smoothing: parseFloat(e.target.value) })}
                      className="w-32 mt-1"
                      placeholder="1.0"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Higher values = more regularization (prevents overfitting)
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Other Preprocessing Section */}
      <Card className="p-6">
        <h3 className="text-lg font-semibold text-gray-900 mb-4 flex items-center">
          <span className="bg-green-100 text-green-600 px-3 py-1 rounded-full text-sm mr-3">3</span>
          Additional Preprocessing
        </h3>

        <div className="space-y-4">
          {/* Handle Missing Values */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="handle-missing"
                  checked={options.handle_missing}
                  onCheckedChange={(checked) => setOptions({ ...options, handle_missing: checked })}
                />
                <Label htmlFor="handle-missing" className="font-medium text-gray-900">
                  Handle Missing Values
                </Label>
              </div>
              {options.handle_missing && (
                <div className="ml-11 mt-3">
                  <Select
                    value={options.missing_method}
                    onValueChange={(value) => setOptions({ ...options, missing_method: value })}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mean">Mean Imputation</SelectItem>
                      <SelectItem value="median">Median Imputation</SelectItem>
                      <SelectItem value="mode">Mode Imputation</SelectItem>
                      <SelectItem value="knn">KNN Imputation</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          </div>

          {/* Remove Outliers */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="remove-outliers"
                  checked={options.remove_outliers}
                  onCheckedChange={(checked) => setOptions({ ...options, remove_outliers: checked })}
                />
                <Label htmlFor="remove-outliers" className="font-medium text-gray-900">
                  Remove Outliers (IQR Method)
                </Label>
              </div>
            </div>
          </div>

          {/* Feature Scaling */}
          <div className="flex items-start justify-between p-4 bg-gray-50 rounded-lg">
            <div className="flex-1">
              <div className="flex items-center space-x-3">
                <Switch
                  id="scale-features"
                  checked={options.scale_features}
                  onCheckedChange={(checked) => setOptions({ ...options, scale_features: checked })}
                />
                <Label htmlFor="scale-features" className="font-medium text-gray-900">
                  Scale Features (StandardScaler)
                </Label>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Apply Button */}
      <div className="flex justify-end">
        <Button
          onClick={handlePreprocess}
          disabled={processing}
          className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-8 py-6 text-lg"
          data-testid="apply-preprocessing-btn"
        >
          {processing ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <CheckCircle className="w-5 h-5 mr-2" />
              Apply Preprocessing
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
