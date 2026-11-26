const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const searchDirs = [
  'd:\\medminds\\backend',
  'd:\\medminds\\backend\\data',
  'd:\\medminds\\backend\\test-fixtures',
  'd:\\medminds',
  'C:\\Users\\rsaba\\Downloads',
  'C:\\Users\\rsaba\\Desktop'
];

searchDirs.forEach(dir => {
  if (!fs.existsSync(dir)) return;
  try {
    const files = fs.readdirSync(dir);
    files.forEach(f => {
      if (f.endsWith('.xlsx') || f.endsWith('.xls') || f.endsWith('.csv')) {
        const fullPath = path.join(dir, f);
        try {
          const workbook = XLSX.readFile(fullPath);
          console.log('\n=======================================');
          console.log('FILE:', fullPath);
          console.log('Sheets:', workbook.SheetNames);
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const json = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
          console.log('First 3 rows:');
          console.log(json.slice(0, 3));
        } catch (err) {
          console.log('Error reading file:', fullPath, err.message);
        }
      }
    });
  } catch (err) {
    console.log('Error reading directory:', dir, err.message);
  }
});
