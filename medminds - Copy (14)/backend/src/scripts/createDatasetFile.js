const fs = require('fs');
const path = require('path');
const XLSX = require('xlsx');

const dataDir = path.join(__dirname, '../../data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const doctorRecords = [
  {
    "Registration Number": "MCI-IND-2018-88492",
    "Doctor Name": "Dr. Arun Kumar",
    "Medical Council": "Medical Council of India (MCI)",
    "Qualification": "MBBS, MD (Cardiology)",
    "Specialty": "Cardiology",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "MCI-102030",
    "Doctor Name": "Dr. Rajesh Sharma",
    "Medical Council": "Medical Council of India (MCI)",
    "Qualification": "MBBS, DM (Neurology)",
    "Specialty": "Neurology",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "DMC-2020-4512",
    "Doctor Name": "Dr. Priya Nair",
    "Medical Council": "Delhi Medical Council (DMC)",
    "Qualification": "MBBS, MS (Orthopedics)",
    "Specialty": "Orthopedics",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "KMC-2019-9988",
    "Doctor Name": "Dr. Ananya Roy",
    "Medical Council": "Karnataka Medical Council",
    "Qualification": "MBBS, MD (General Medicine)",
    "Specialty": "General Medicine",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "NMC-2021-3344",
    "Doctor Name": "Dr. Vikram Patel",
    "Medical Council": "National Medical Commission (NMC)",
    "Qualification": "MBBS, MD (Cardiology)",
    "Specialty": "Cardiology",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "MMC-2017-5566",
    "Doctor Name": "Dr. Meena Swaminathan",
    "Medical Council": "Maharashtra Medical Council",
    "Qualification": "MBBS, DM (Neurology)",
    "Specialty": "Neurology",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "TNMC-2022-7788",
    "Doctor Name": "Dr. Suresh Menon",
    "Medical Council": "Tamil Nadu Medical Council",
    "Qualification": "MBBS, MS (Orthopedics)",
    "Specialty": "Orthopedics",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "MCI-IND-2020-11223",
    "Doctor Name": "Dr. Kavitha Sundaram",
    "Medical Council": "Medical Council of India (MCI)",
    "Qualification": "MBBS, MD (Dermatology)",
    "Specialty": "Dermatology",
    "Status": "ACTIVE"
  },
  {
    "Registration Number": "DMC-2018-00991",
    "Doctor Name": "Dr. Sanjay Gupta",
    "Medical Council": "Delhi Medical Council (DMC)",
    "Qualification": "MBBS, MD (Cardiology)",
    "Specialty": "Cardiology",
    "Status": "INACTIVE"
  }
];

const worksheet = XLSX.utils.json_to_sheet(doctorRecords);
const workbook = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(workbook, worksheet, "DoctorRegistry");

const filePath = path.join(dataDir, "doctor_registry.xlsx");
XLSX.writeFile(workbook, filePath);

console.log("Successfully created doctor registry dataset at:", filePath);
