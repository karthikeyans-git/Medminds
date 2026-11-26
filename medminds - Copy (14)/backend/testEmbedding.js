require('dotenv').config();
const { GoogleGenAI } = require('@google/genai');

async function runTest() {
  const apiKeyLoaded = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
  console.log(`GEMINI_API_KEY loaded: ${apiKeyLoaded}`);

  if (!apiKeyLoaded) {
    console.error('Gemini embedding request: FAIL');
    console.error('Error: GEMINI_API_KEY is not defined in environment or .env');
    process.exit(1);
  }

  const modelName = 'gemini-embedding-2';
  console.log(`Gemini model: ${modelName}`);

  try {
    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY
    });

    const testText = 'Acute inferior wall myocardial infarction with right ventricular involvement.';

    const response = await ai.models.embedContent({
      model: modelName,
      contents: testText,
      config: {
        outputDimensionality: 768
      }
    });

    let values = null;
    if (response.embeddings && response.embeddings.length > 0 && response.embeddings[0].values) {
      values = response.embeddings[0].values;
    } else if (response.embedding && response.embedding.values) {
      values = response.embedding.values;
    }

    if (!values) {
      console.log('Embedding request: FAIL');
      console.error('Error: No embedding values returned in response');
      process.exit(1);
    }

    const dims = values.length;
    if (dims === 768) {
      console.log('Embedding request: PASS');
      console.log(`Embedding dimensions: ${dims}`);
    } else {
      console.log('Embedding request: FAIL');
      console.log(`Embedding dimensions: ${dims} (Expected 768)`);
      process.exit(1);
    }
  } catch (err) {
    console.log('Embedding request: FAIL');
    // Safe diagnostic error printing
    const status = err.status || err.statusCode || (err.response && err.response.status);
    const code = err.code || (err.error && err.error.code) || err.name;
    const message = (err.error && err.error.message) || err.message;
    console.error('Safe Diagnostic Error:');
    if (status) console.error(`- HTTP Status: ${status}`);
    if (code) console.error(`- Error Code: ${code}`);
    if (message) console.error(`- Error Message: ${message}`);
    process.exit(1);
  }
}

runTest();
