// backend/testSwaggerLive.js
const http = require('http');

async function testEndpoint(path) {
  return new Promise((resolve, reject) => {
    http.get(`http://localhost:5000${path}`, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

async function run() {
  console.log('--- Starting MediCase Swagger Live Test ---');
  
  // Wait 1 second to ensure server is listening
  await new Promise(r => setTimeout(r, 1000));

  try {
    // 1. Test Health
    const health = await testEndpoint('/api/health');
    console.log(`GET /api/health: ${health.status} ${health.body}`);

    // 2. Test Swagger HTML UI
    const docs = await testEndpoint('/api-docs/');
    console.log(`GET /api-docs/: ${docs.status} (Length: ${docs.body.length} bytes)`);
    const hasSwaggerTitle = docs.body.includes('MediCase API Documentation') || docs.body.includes('Swagger UI');
    console.log(`Swagger UI HTML verified: ${hasSwaggerTitle ? 'PASS' : 'FAIL'}`);

    // 3. Test Swagger Spec JSON
    const specRes = await testEndpoint('/api-docs.json');
    console.log(`GET /api-docs.json: ${specRes.status} (Length: ${specRes.body.length} bytes)`);
    const spec = JSON.parse(specRes.body);
    
    console.log(`OpenAPI version: ${spec.openapi}`);
    console.log(`API Title: ${spec.info.title}`);
    console.log(`API Version: ${spec.info.version}`);
    
    // Count endpoints
    let endpointCount = 0;
    for (const p in spec.paths) {
      for (const m in spec.paths[p]) {
        if (['get', 'post', 'patch', 'put', 'delete'].includes(m.toLowerCase())) {
          endpointCount++;
        }
      }
    }
    console.log(`Total documented endpoints: ${endpointCount}`);

    // Check tags
    console.log(`Total tags: ${spec.tags.length}`);
    spec.tags.forEach(t => console.log(`  - Tag: ${t.name}`));

    // Check security scheme
    const hasBearer = !!(spec.components && spec.components.securitySchemes && spec.components.securitySchemes.bearerAuth);
    console.log(`bearerAuth security scheme present: ${hasBearer ? 'PASS' : 'FAIL'}`);

    // Check sensitive info leakage
    const specString = JSON.stringify(spec);
    const hasSecretKey = specString.includes(process.env.GEMINI_API_KEY || 'AIzaSy');
    console.log(`No sensitive key leaked in spec: ${!hasSecretKey ? 'PASS' : 'FAIL'}`);

    console.log('\n--- VERIFICATION RESULT ---');
    if (health.status === 200 && docs.status === 200 && specRes.status === 200 && endpointCount === 38 && hasBearer) {
      console.log('ALL SWAGGER TESTS PASSED SUCCESSFULLY!');
      process.exit(0);
    } else {
      console.error('VERIFICATION FAILED: Mismatch in expected Swagger UI results.');
      process.exit(1);
    }
  } catch (err) {
    console.error('Error during Swagger verification:', err);
    process.exit(1);
  }
}

// Require server so it starts listening
require('./src/server');
run();
