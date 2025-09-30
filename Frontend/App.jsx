import React, { useState, useEffect } from 'react';
// Updated imports for more relevant icons
import { RefreshCcw, FileText, Clipboard, Star, CheckCircle, AlertTriangle, Target } from 'lucide-react'; 
import { AnimatePresence, motion } from 'framer-motion';

// --- COMPONENT START ---

export default function App() {
  const [resumeFile, setResumeFile] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const backendUrl = "http://127.0.0.1:8000";

  // --- HANDLERS ---

  const handleFileChange = (e) => {
    // Basic file validation for type and size (5MB limit)
    const file = e.target.files[0];
    if (file && file.size > 5 * 1024 * 1024) {
      setError('File size exceeds 5MB limit.');
      setResumeFile(null);
      return;
    }
    setResumeFile(file);
    setResult(null);
    setError(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!resumeFile || !jobDescription) {
      setError('Please upload a resume and enter a job description.');
      return;
    }

    setLoading(true);
    setError(null);
    setResult(null);

    const formData = new FormData();
    formData.append('resume_file', resumeFile);
    formData.append('job_description', jobDescription);

    try {
      const response = await fetch(`${backendUrl}/analyze-match`, {
        method: 'POST',
        body: formData,
      });

      // Check for specific backend errors (like the 400 validation error)
      if (!response.ok) {
        const errorData = await response.json();
        // Assuming the backend sends an error detail property
        const errorMessage = errorData.detail || `Server error (${response.status}): Could not analyze match.`;
        throw new Error(errorMessage);
      }

      const data = await response.json();
      setResult(data);
    } catch (err) {
      console.error('Fetch error:', err);
      // Ensure the error message is user-friendly
      setError(err.message || 'An unknown network error occurred.'); 
    } finally {
      setLoading(false);
    }
  };

  // --- RESULT RENDERER (CREATIVE REDESIGN) ---

  const renderResults = () => {
    if (!result) return null;

    const score = Math.round(result.match_score);
    // Dynamic colors and messages based on the score
    const scoreColor = score >= 80 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-600';
    const scoreStrokeColor = score >= 80 ? 'text-green-500' : score >= 50 ? 'text-yellow-500' : 'text-red-500';
    const scoreBorderColor = score >= 80 ? 'border-green-500' : score >= 50 ? 'border-yellow-500' : 'border-red-500';
    const matchMessage = score >= 80 ? 'Excellent Alignment! Ready for interview.' : score >= 50 ? 'Moderate Match. Recommend skill review.' : 'Poor Alignment. Significant upskilling needed.';
    const statusIcon = score >= 50 ? <CheckCircle size={28} className="mr-3" /> : <AlertTriangle size={28} className="mr-3" />;


    return (
      <AnimatePresence>
        <motion.div
          className="w-full grid grid-cols-1 md:grid-cols-2 gap-8 mt-10" // Use grid layout
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
        >
          {/* Match Score Card - Creativity Applied */}
          <div className={`bg-white p-8 rounded-xl shadow-2xl border-b-8 ${scoreBorderColor} transition-transform hover:scale-[1.01]`}>
            <h3 className={`text-2xl font-extrabold ${scoreColor} flex items-center mb-6`}>
              {statusIcon} 
              Compatibility: {matchMessage.split('.')[0]}
            </h3>
            
            <div className="flex flex-col items-center justify-center">
              <div className="relative w-40 h-40"> {/* Increased size */}
                <svg className="w-full h-full transform -rotate-90">
                  {/* Background Track */}
                  <circle
                    className="text-gray-200"
                    strokeWidth="10" 
                    stroke="currentColor"
                    fill="transparent"
                    r="60"
                    cx="80"
                    cy="80"
                  />
                  {/* Foreground Progress (Dynamic Color) */}
                  <motion.circle
                    className={`${scoreStrokeColor} transition-all duration-1000 ease-out`}
                    strokeWidth="10"
                    strokeDasharray={377} // Circumference for r=60
                    strokeDashoffset={377 - (score / 100) * 377}
                    strokeLinecap="round"
                    stroke="currentColor"
                    fill="transparent"
                    r="60"
                    cx="80"
                    cy="80"
                    initial={{ strokeDashoffset: 377 }}
                    animate={{ strokeDashoffset: 377 - (score / 100) * 377 }}
                    transition={{ duration: 1.5 }}
                  />
                </svg>
                {/* Percentage text */}
                <div className="absolute inset-0 flex items-center justify-center">
                  <motion.span 
                    className={`text-6xl font-extrabold ${scoreColor}`}
                    initial={{ scale: 0.5 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 0.5, delay: 1 }}
                  >
                    {score}%
                  </motion.span>
                </div>
              </div>
              
              {/* Actionable Message */}
              <p className="mt-6 text-center text-lg font-semibold text-gray-700">
                <span className="font-bold">Recommendation:</span> {matchMessage}
              </p>

              {/* Visual Linear Gauge */}
              <div className="mt-4 w-full max-w-xs h-2 bg-gray-200 rounded-full overflow-hidden">
                <motion.div 
                    className={`h-full ${scoreBorderColor.replace('border', 'bg')} rounded-full`}
                    initial={{ width: "0%" }}
                    animate={{ width: `${score}%` }}
                    transition={{ duration: 1.5, type: "spring" }}
                    aria-label={`Match score progress ${score} percent`}
                />
            </div>

            </div>
          </div>

          {/* Suggested Skills Card - Creativity Applied */}
          <div className="bg-white p-8 rounded-xl shadow-2xl border-b-8 border-indigo-600 transition-transform hover:scale-[1.01]">
            <h3 className="text-2xl font-extrabold text-indigo-600 flex items-center mb-6">
              <Target size={28} className="mr-3" />
              Your Upskilling Roadmap
            </h3>
            
            {result.missing_skills && result.missing_skills.length > 0 ? (
              <ul className="space-y-4">
                {result.missing_skills.map((skill, index) => (
                  <motion.li
                    key={index}
                    className="flex items-center justify-between text-gray-800 bg-orange-50 p-4 rounded-xl border border-orange-200 shadow-sm"
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: index * 0.15, duration: 0.4 }}
                  >
                    <span className="flex items-center font-medium">
                      <AlertTriangle size={20} className="text-orange-500 mr-3 flex-shrink-0" />
                      {skill}
                    </span>
                    
                    {/* Interactive Element (The 'Catchy' Part) */}
                    <button 
                        className="ml-4 px-3 py-1 text-xs font-bold text-white bg-indigo-500 rounded-lg hover:bg-indigo-600 transition-colors shadow-md"
                        onClick={() => alert(`Ideally this redirects to an Infosys Learning Portal for: ${skill}`)}
                    >
                        Learn Now
                    </button>
                  </motion.li>
                ))}
              </ul>
            ) : (
              <div className="flex items-center p-4 bg-green-100 rounded-lg border border-green-200">
                <CheckCircle size={24} className="text-green-500 mr-3" />
                <p className="text-gray-700 font-medium">No significant skill gaps found. Highly recommended!</p>
              </div>
            )}
          </div>
        </motion.div>
    </AnimatePresence>
    );
  };

  // --- MAIN RENDER ---

  return (
    <div className="bg-gray-50 min-h-screen font-sans p-4 sm:p-8 flex items-center justify-center">
      <div className="w-full max-w-5xl"> {/* Increased max width for the two-column input */}
        
        <header className="text-center mb-10">
          <h1 className="text-4xl sm:text-6xl font-extrabold text-gray-900 leading-tight">
            Infosys <span className="text-indigo-600">SkillMatch</span>
          </h1>
          <p className="mt-4 text-lg sm:text-xl text-gray-600 font-light">
            The smart assistant for recruiters and job seekers.
          </p>
        </header>
        
        <main className="bg-white p-6 sm:p-10 rounded-3xl shadow-2xl border border-gray-100">
          
          {/* INPUTS - Structured into two columns */}
          <form onSubmit={handleSubmit} className="space-y-8">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {/* Column 1: Resume Upload Section */}
              <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 shadow-inner">
                <label htmlFor="resume_file" className="block text-2xl font-bold text-gray-800 mb-4 flex items-center">
                  <FileText size={24} className="text-indigo-600 mr-2" /> 1. Upload Resume
                </label>
                
                <div className="flex items-center justify-center w-full">
                  <label
                    htmlFor="resume_file"
                    className="flex flex-col items-center justify-center w-full h-48 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer bg-white hover:bg-indigo-50 transition-colors"
                  >
                    <div className="flex flex-col items-center justify-center pt-5 pb-6">
                      <FileText size={40} className="text-indigo-400 mb-2" />
                      <p className="mb-2 text-sm text-gray-500">
                        <span className="font-semibold text-indigo-600">Click to browse</span> or drag and drop
                      </p>
                      <p className="text-xs text-gray-500">PDF, DOCX (Max 5MB)</p>
                    </div>
                    <input
                      id="resume_file"
                      type="file"
                      className="hidden"
                      onChange={handleFileChange}
                      accept=".pdf,.docx"
                      aria-label="Upload Resume File"
                    />
                  </label>
                </div>
                
                {resumeFile && (
                  <motion.p 
                    className="mt-3 text-sm font-medium text-gray-700 bg-green-100 p-2 rounded-lg flex items-center justify-center"
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <CheckCircle size={16} className="text-green-600 mr-2" />
                    File Ready: <span className="font-bold ml-1">{resumeFile.name}</span>
                  </motion.p>
                )}
                {error && error.includes('size exceeds') && (
                  <p className="mt-3 text-sm text-red-600 font-medium">{error}</p>
                )}
              </div>

              {/* Column 2: Job Description Section */}
              <div className="bg-gray-50 p-6 rounded-xl border border-gray-200 shadow-inner">
                <label htmlFor="job_description" className="block text-2xl font-bold text-gray-800 mb-4 flex items-center">
                  <Clipboard size={24} className="text-indigo-600 mr-2" /> 2. Paste Job Description
                </label>
                <div className="relative">
                  <textarea
                    id="job_description"
                    rows="10"
                    className="block p-4 w-full text-sm text-gray-900 bg-white rounded-xl border-2 border-gray-300 focus:border-indigo-500 focus:ring-indigo-500 transition-colors shadow-sm"
                    placeholder="E.g., Senior Data Analyst. Responsibilities include SQL, Python, and data visualization..."
                    value={jobDescription}
                    onChange={(e) => {
                      setJobDescription(e.target.value);
                      setError(null); // Clear error on change
                    }}
                    required
                    aria-label="Job Description Input"
                  ></textarea>
                  <div
                    className="absolute top-4 right-4 p-2 cursor-pointer text-gray-400 hover:text-indigo-600 transition-colors"
                    onClick={() => {
                      navigator.clipboard.readText().then((text) => setJobDescription(text));
                    }}
                    title="Paste from clipboard"
                  >
                    <Clipboard size={20} />
                  </div>
                </div>
              </div>
            </div>

            {/* Submit Button & Overall Feedback */}
            <div className="flex flex-col items-center justify-center pt-4">
              <motion.button
                type="submit"
                className="w-full md:w-1/2 px-8 py-3 bg-indigo-600 text-white text-xl font-bold rounded-xl shadow-lg hover:bg-indigo-700 focus:outline-none focus:ring-4 focus:ring-indigo-500 focus:ring-opacity-70 transition-all duration-300 disabled:bg-indigo-300 disabled:cursor-not-allowed"
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                disabled={loading}
              >
                {loading ? (
                  <span className="flex items-center justify-center">
                    <RefreshCcw className="animate-spin mr-3 h-5 w-5" /> Analyzing with Gemini AI...
                  </span>
                ) : (
                  'Analyze Match & Generate Skills'
                )}
              </motion.button>
              
              {/* Display General Error Message */}
              {error && !error.includes('size exceeds') && (
                <motion.div
                  className="mt-4 p-3 bg-red-100 text-red-700 rounded-lg border border-red-300 text-sm font-medium w-full md:w-1/2 text-center"
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  <p>{error}</p>
                </motion.div>
              )}
            </div>
          </form>

          {/* RESULTS DISPLAY SECTION */}
          {result && renderResults()}
          
        </main>
      </div>
    </div>
  );
}