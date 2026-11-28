import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertLocalDemoEnvironment } from './demo-safety.js';

const DEMO_EMAIL = 'admin@primecare.test';
const IMAGE = (name) => ({ url: `http://localhost:3000/images/${name}.svg`, publicId: '' });
const localized = (en, bn) => ({ en, bn });
const credentialsFile = resolve(dirname(fileURLToPath(import.meta.url)), '../../docs/demo-credentials.local.md');

async function demoAdminPassword() {
  if (process.env.DEMO_SUPER_ADMIN_PASSWORD) return process.env.DEMO_SUPER_ADMIN_PASSWORD;
  const markdown = await readFile(credentialsFile, 'utf8');
  const email = markdown.match(/^Email:\s*`([^`]+)`$/m)?.[1];
  const password = markdown.match(/^Password:\s*`([^`]+)`$/m)?.[1];
  return email === DEMO_EMAIL ? password || '' : '';
}

function daysAgo(days) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function addCount(counts, action, module) {
  counts[action][module] = (counts[action][module] || 0) + 1;
}

function canonical(value) {
  if (value instanceof Date) return value.toISOString();
  if (value && typeof value.toHexString === 'function') return value.toHexString();
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

function matchesPayload(existing, payload) {
  const current = existing.toObject ? existing.toObject() : existing;
  return Object.entries(payload).every(([key, value]) => JSON.stringify(canonical(current[key])) === JSON.stringify(canonical(value)));
}

const departmentRows = [
  ['demo-cardiology', 'Cardiology', 'কার্ডিওলজি', 'Fictional demo heart and vascular care department.', 'কাল্পনিক ডেমো হৃদ্‌রোগ ও রক্তনালি সেবা বিভাগ।'],
  ['demo-medicine', 'Medicine', 'মেডিসিন', 'Fictional demo adult medicine consultation department.', 'কাল্পনিক ডেমো প্রাপ্তবয়স্ক মেডিসিন পরামর্শ বিভাগ।'],
  ['demo-gynecology', 'Gynecology & Obstetrics', 'স্ত্রীরোগ ও প্রসূতিবিদ্যা', 'Fictional demo women’s health department.', 'কাল্পনিক ডেমো নারীস্বাস্থ্য বিভাগ।'],
  ['demo-pediatrics', 'Pediatrics', 'শিশুরোগ', 'Fictional demo child health department.', 'কাল্পনিক ডেমো শিশুসেবা বিভাগ।'],
  ['demo-orthopedics', 'Orthopedics', 'অর্থোপেডিকস', 'Fictional demo bone and joint care department.', 'কাল্পনিক ডেমো হাড় ও অস্থিসন্ধি সেবা বিভাগ।'],
  ['demo-neurology', 'Neurology', 'নিউরোলজি', 'Fictional demo brain and nerve care department.', 'কাল্পনিক ডেমো মস্তিষ্ক ও স্নায়ু সেবা বিভাগ।'],
  ['demo-dermatology', 'Dermatology', 'চর্মরোগ', 'Fictional demo skin and allergy care department.', 'কাল্পনিক ডেমো ত্বক ও অ্যালার্জি সেবা বিভাগ।'],
  ['demo-ent', 'ENT', 'নাক কান গলা', 'Fictional demo ear, nose and throat department.', 'কাল্পনিক ডেমো নাক, কান ও গলা সেবা বিভাগ।'],
];

const categoryRows = [
  ['demo-pathology', 'Pathology & Laboratory', 'প্যাথলজি ও ল্যাবরেটরি', 'Fictional demo laboratory tests.', 'কাল্পনিক ডেমো ল্যাবরেটরি পরীক্ষা।'],
  ['demo-imaging', 'Imaging', 'ইমেজিং', 'Fictional demo radiology and imaging tests.', 'কাল্পনিক ডেমো রেডিওলজি ও ইমেজিং পরীক্ষা।'],
  ['demo-cardiac-tests', 'Cardiac Tests', 'হৃদ্‌যন্ত্র পরীক্ষা', 'Fictional demo heart diagnostics.', 'কাল্পনিক ডেমো হৃদ্‌যন্ত্রের পরীক্ষা।'],
  ['demo-hormone', 'Hormone Tests', 'হরমোন পরীক্ষা', 'Fictional demo hormone and thyroid tests.', 'কাল্পনিক ডেমো হরমোন ও থাইরয়েড পরীক্ষা।'],
  ['demo-microbiology', 'Microbiology', 'মাইক্রোবায়োলজি', 'Fictional demo microbiology tests.', 'কাল্পনিক ডেমো মাইক্রোবায়োলজি পরীক্ষা।'],
  ['demo-womens-health', 'Women’s Health', 'নারীস্বাস্থ্য', 'Fictional demo women’s health tests.', 'কাল্পনিক ডেমো নারীস্বাস্থ্য পরীক্ষা।'],
  ['demo-preventive', 'Preventive Health', 'প্রতিরোধমূলক স্বাস্থ্য', 'Fictional demo preventive screening tests.', 'কাল্পনিক ডেমো প্রতিরোধমূলক স্বাস্থ্য পরীক্ষা।'],
  ['demo-neurology-tests', 'Neurology Tests', 'নিউরোলজি পরীক্ষা', 'Fictional demo neurology diagnostics.', 'কাল্পনিক ডেমো নিউরোলজি ডায়াগনস্টিক পরীক্ষা।'],
];

const doctorRows = [
  { slug: 'demo-dr-samira-hossain', name: localized('Dr. Samira Hossain', 'ডা. সামিরা হোসেন'), department: 'demo-cardiology', designation: localized('Consultant Cardiologist', 'কনসালট্যান্ট হৃদ্‌রোগ বিশেষজ্ঞ'), qualification: localized('MBBS, MD (Cardiology)', 'এমবিবিএস, এমডি (কার্ডিওলজি)'), specialization: localized('Heart failure and preventive cardiology', 'হার্ট ফেইলিউর ও প্রতিরোধমূলক হৃদ্‌রোগ চিকিৎসা'), experienceYears: 12, days: ['saturday', 'monday', 'wednesday'] },
  { slug: 'demo-dr-farhan-ahmed', name: localized('Dr. Farhan Ahmed', 'ডা. ফারহান আহমেদ'), department: 'demo-medicine', designation: localized('Senior Consultant, Medicine', 'সিনিয়র কনসালট্যান্ট, মেডিসিন'), qualification: localized('MBBS, FCPS (Medicine)', 'এমবিবিএস, এফসিপিএস (মেডিসিন)'), specialization: localized('Adult medicine and diabetes care', 'প্রাপ্তবয়স্কদের মেডিসিন ও ডায়াবেটিস সেবা'), experienceYears: 15, days: ['sunday', 'tuesday', 'thursday'] },
  { slug: 'demo-dr-nusrat-jahan', name: localized('Dr. Nusrat Jahan', 'ডা. নুসরাত জাহান'), department: 'demo-gynecology', designation: localized('Consultant, Gynecology & Obstetrics', 'কনসালট্যান্ট, স্ত্রীরোগ ও প্রসূতিবিদ্যা'), qualification: localized('MBBS, DGO, FCPS (OBGYN)', 'এমবিবিএস, ডিজিও, এফসিপিএস (স্ত্রীরোগ ও প্রসূতিবিদ্যা)'), specialization: localized('Maternal health and gynecology', 'মাতৃস্বাস্থ্য ও স্ত্রীরোগ চিকিৎসা'), experienceYears: 10, days: ['saturday', 'monday', 'thursday'] },
  { slug: 'demo-dr-rahim-uddin', name: localized('Dr. Rahim Uddin', 'ডা. রহিম উদ্দিন'), department: 'demo-pediatrics', designation: localized('Consultant Pediatrician', 'কনসালট্যান্ট শিশুরোগ বিশেষজ্ঞ'), qualification: localized('MBBS, DCH, FCPS (Pediatrics)', 'এমবিবিএস, ডিসিএইচ, এফসিপিএস (শিশুরোগ)'), specialization: localized('Child health and newborn care', 'শিশুস্বাস্থ্য ও নবজাতক পরিচর্যা'), experienceYears: 9, days: ['sunday', 'tuesday', 'wednesday'] },
  { slug: 'demo-dr-tanvir-kabir', name: localized('Dr. Tanvir Kabir', 'ডা. তানভীর কবির'), department: 'demo-orthopedics', designation: localized('Consultant Orthopedic Surgeon', 'কনসালট্যান্ট অর্থোপেডিক সার্জন'), qualification: localized('MBBS, MS (Orthopedics)', 'এমবিবিএস, এমএস (অর্থোপেডিকস)'), specialization: localized('Joint, fracture and sports injury care', 'অস্থিসন্ধি, হাড় ভাঙা ও ক্রীড়াজনিত আঘাতের চিকিৎসা'), experienceYears: 11, days: ['saturday', 'monday', 'wednesday'] },
  { slug: 'demo-dr-sadia-karim', name: localized('Dr. Sadia Karim', 'ডা. সাদিয়া করিম'), department: 'demo-neurology', designation: localized('Consultant Neurologist', 'কনসালট্যান্ট নিউরোলজিস্ট'), qualification: localized('MBBS, FCPS (Neurology)', 'এমবিবিএস, এফসিপিএস (নিউরোলজি)'), specialization: localized('Headache and nerve disorders', 'মাথাব্যথা ও স্নায়ুরোগ'), experienceYears: 8, days: ['sunday', 'tuesday', 'thursday'] },
  { slug: 'demo-dr-mahin-islam', name: localized('Dr. Mahin Islam', 'ডা. মাহিন ইসলাম'), department: 'demo-dermatology', designation: localized('Consultant Dermatologist', 'কনসালট্যান্ট চর্মরোগ বিশেষজ্ঞ'), qualification: localized('MBBS, DDV', 'এমবিবিএস, ডিডিভি'), specialization: localized('Skin, hair and allergy care', 'ত্বক, চুল ও অ্যালার্জি সেবা'), experienceYears: 7, days: ['saturday', 'monday', 'wednesday'] },
  { slug: 'demo-dr-omar-siddique', name: localized('Dr. Omar Siddique', 'ডা. ওমর সিদ্দিকী'), department: 'demo-ent', designation: localized('Consultant ENT Surgeon', 'কনসালট্যান্ট নাক-কান-গলা সার্জন'), qualification: localized('MBBS, DLO, FCPS (ENT)', 'এমবিবিএস, ডিএলও, এফসিপিএস (নাক-কান-গলা)'), specialization: localized('Sinus and hearing care', 'সাইনাস ও শ্রবণ সেবা'), experienceYears: 13, days: ['sunday', 'tuesday', 'thursday'] },
  { slug: 'demo-dr-maliha-akter', name: localized('Dr. Maliha Akter', 'ডা. মালিহা আক্তার'), department: 'demo-medicine', designation: localized('Consultant, Internal Medicine', 'কনসালট্যান্ট, ইন্টারনাল মেডিসিন'), qualification: localized('MBBS, MRCP (UK)', 'এমবিবিএস, এমআরসিপি (যুক্তরাজ্য)'), specialization: localized('Preventive care and hypertension', 'প্রতিরোধমূলক সেবা ও উচ্চ রক্তচাপ'), experienceYears: 6, days: ['saturday', 'monday', 'wednesday'] },
  { slug: 'demo-dr-ayon-chowdhury', name: localized('Dr. Ayon Chowdhury', 'ডা. অয়ন চৌধুরী'), department: 'demo-cardiology', designation: localized('Associate Consultant, Cardiology', 'সহযোগী কনসালট্যান্ট, হৃদ্‌রোগ'), qualification: localized('MBBS, D-CARD', 'এমবিবিএস, ডি-কার্ড'), specialization: localized('ECG and cardiovascular risk review', 'ইসিজি ও হৃদ্‌রোগের ঝুঁকি মূল্যায়ন'), experienceYears: 5, days: ['sunday', 'tuesday', 'thursday'] },
];

const testRows = [
  ['demo-cbc', 'Complete Blood Count (CBC)', 'সম্পূর্ণ রক্ত গণনা (সিবিসি)', 'demo-pathology', 450, 'Whole blood (EDTA)', 'Same day', false, 0],
  ['demo-fasting-blood-sugar', 'Fasting Blood Sugar', 'খালি পেটে রক্তের শর্করা', 'demo-pathology', 180, 'Fluoride plasma', 'Same day', true, 8],
  ['demo-hba1c', 'HbA1c', 'এইচবিএ১সি', 'demo-pathology', 850, 'Whole blood (EDTA)', 'Same day', false, 0],
  ['demo-lipid-profile', 'Lipid Profile', 'লিপিড প্রোফাইল', 'demo-pathology', 1100, 'Serum', 'Same day', true, 10],
  ['demo-tsh', 'Thyroid Function Test (TSH)', 'থাইরয়েড পরীক্ষা (টিএসএইচ)', 'demo-pathology', 700, 'Serum', 'Next day', false, 0],
  ['demo-liver-function', 'Liver Function Test', 'লিভার ফাংশন পরীক্ষা', 'demo-pathology', 1200, 'Serum', 'Next day', false, 0],
  ['demo-kidney-function', 'Kidney Function Test', 'কিডনি ফাংশন পরীক্ষা', 'demo-pathology', 900, 'Serum', 'Same day', false, 0],
  ['demo-urine-re', 'Urine R/E', 'প্রস্রাবের আর/ই', 'demo-pathology', 250, 'Urine', 'Same day', false, 0],
  ['demo-dengue-ns1', 'Dengue NS1 Antigen', 'ডেঙ্গু এনএস১ অ্যান্টিজেন', 'demo-pathology', 700, 'Serum', 'Same day', false, 0],
  ['demo-ecg', 'ECG (12 Lead)', 'ইসিজি (১২ লিড)', 'demo-cardiac-tests', 500, 'Electrical tracing', 'Within 30 minutes', false, 0],
  ['demo-chest-xray', 'Chest X-Ray (PA View)', 'বুকের এক্স-রে (পিএ ভিউ)', 'demo-imaging', 600, 'Digital radiograph', 'Within 2 hours', false, 0],
  ['demo-ultrasound-abdomen', 'Ultrasound Whole Abdomen', 'সম্পূর্ণ পেটের আল্ট্রাসনোগ্রাম', 'demo-imaging', 1500, 'Ultrasound imaging', 'Same day', true, 0],
  ['demo-vitamin-d', 'Vitamin D (25-OH)', 'ভিটামিন ডি (২৫-ওএইচ)', 'demo-pathology', 1400, 'Serum', 'Next day', false, 0],
  ['demo-serum-electrolytes', 'Serum Electrolytes', 'সিরাম ইলেক্ট্রোলাইট', 'demo-pathology', 650, 'Serum', 'Same day', false, 0],
  ['demo-creatinine', 'Serum Creatinine', 'সিরাম ক্রিয়েটিনিন', 'demo-pathology', 350, 'Serum', 'Same day', false, 0],
  ['demo-urine-culture', 'Urine Culture & Sensitivity', 'প্রস্রাব কালচার ও সংবেদনশীলতা', 'demo-microbiology', 900, 'Urine', '48–72 hours', false, 0],
  ['demo-crp', 'C-Reactive Protein (CRP)', 'সি-রিঅ্যাকটিভ প্রোটিন (সিআরপি)', 'demo-pathology', 550, 'Serum', 'Same day', false, 0],
  ['demo-bilirubin', 'Serum Bilirubin', 'সিরাম বিলিরুবিন', 'demo-pathology', 400, 'Serum', 'Same day', false, 0],
  ['demo-prolactin', 'Serum Prolactin', 'সিরাম প্রোল্যাক্টিন', 'demo-hormone', 900, 'Serum', 'Next day', false, 0],
  ['demo-beta-hcg', 'Beta hCG', 'বিটা এইচসিজি', 'demo-womens-health', 850, 'Serum', 'Same day', false, 0],
  ['demo-pap-smear', 'Pap Smear', 'প্যাপ স্মিয়ার', 'demo-womens-health', 1000, 'Cervical sample', '3–5 days', false, 0],
  ['demo-echo', 'Echocardiogram (2D Echo)', 'ইকোকার্ডিওগ্রাম (২ডি ইকো)', 'demo-cardiac-tests', 2200, 'Ultrasound imaging', 'Same day', true, 0],
  ['demo-holter', 'Holter Monitoring (24 Hour)', 'হল্টার মনিটরিং (২৪ ঘণ্টা)', 'demo-cardiac-tests', 3000, 'ECG recording', 'Next day', false, 0],
  ['demo-thyroid-panel', 'Thyroid Panel (T3, T4, TSH)', 'থাইরয়েড প্যানেল (টি৩, টি৪, টিএসএইচ)', 'demo-hormone', 1600, 'Serum', 'Next day', false, 0],
  ['demo-xray-knee', 'X-Ray Knee (AP & Lateral)', 'হাঁটুর এক্স-রে (এপি ও ল্যাটারাল)', 'demo-imaging', 800, 'Digital radiograph', 'Within 2 hours', false, 0],
];

const serviceRows = [
  ['demo-home-sample-collection', 'Home Sample Collection', 'বাসায় নমুনা সংগ্রহ', 'A fictional demo home collection service for eligible test samples.', 'নির্বাচিত পরীক্ষার নমুনার জন্য কাল্পনিক ডেমো বাসায় সংগ্রহ সেবা।', 'hero'],
  ['demo-digital-xray', 'Digital X-Ray', 'ডিজিটাল এক্স-রে', 'A fictional demo digital radiography service.', 'কাল্পনিক ডেমো ডিজিটাল রেডিওগ্রাফি সেবা।', 'test'],
  ['demo-ecg-service', 'ECG Service', 'ইসিজি সেবা', 'A fictional demo 12-lead ECG service.', 'কাল্পনিক ডেমো ১২-লিড ইসিজি সেবা।', 'test'],
  ['demo-ultrasonography', 'Ultrasonography', 'আল্ট্রাসনোগ্রাফি', 'A fictional demo ultrasound imaging service.', 'কাল্পনিক ডেমো আল্ট্রাসাউন্ড ইমেজিং সেবা।', 'test'],
  ['demo-pathology-services', 'Pathology Services', 'প্যাথলজি সেবা', 'A fictional demo laboratory testing service.', 'কাল্পনিক ডেমো ল্যাবরেটরি পরীক্ষা সেবা।', 'test'],
  ['demo-health-checkup', 'Health Checkup Packages', 'স্বাস্থ্য পরীক্ষা প্যাকেজ', 'A fictional demo preventive health checkup service.', 'কাল্পনিক ডেমো প্রতিরোধমূলক স্বাস্থ্য পরীক্ষা সেবা।', 'hero'],
  ['demo-home-ecg', 'Home ECG Visit', 'বাসায় ইসিজি সেবা', 'A fictional demo home ECG visit description.', 'কাল্পনিক ডেমো বাসায় ইসিজি সেবার বিবরণ।', 'test'],
  ['demo-pre-employment-screening', 'Pre-Employment Screening', 'চাকরিপূর্ব স্বাস্থ্য পরীক্ষা', 'A fictional demo screening service for organizations.', 'প্রতিষ্ঠানের জন্য কাল্পনিক ডেমো স্বাস্থ্য পরীক্ষা সেবা।', 'placeholder'],
  ['demo-digital-report', 'Digital Report Access', 'ডিজিটাল রিপোর্ট', 'A fictional demo report access information service.', 'কাল্পনিক ডেমো রিপোর্ট দেখার তথ্য সেবা।', 'gallery'],
  ['demo-preventive-consultation', 'Preventive Health Consultation', 'প্রতিরোধমূলক স্বাস্থ্য পরামর্শ', 'A fictional demo preventive consultation description.', 'কাল্পনিক ডেমো প্রতিরোধমূলক স্বাস্থ্য পরামর্শের বিবরণ।', 'doctor'],
];

const galleryRows = [
  ['Demo Diagnostic Reception', 'ডেমো ডায়াগনস্টিক রিসেপশন', 'Reception', 'রিসেপশন'],
  ['Demo Laboratory', 'ডেমো ল্যাবরেটরি', 'Laboratory', 'ল্যাবরেটরি'],
  ['Demo Imaging Room', 'ডেমো ইমেজিং কক্ষ', 'Imaging', 'ইমেজিং'],
  ['Demo Patient Waiting Area', 'ডেমো রোগী অপেক্ষাকক্ষ', 'Facilities', 'সুবিধা'],
  ['Demo Sample Collection Desk', 'ডেমো নমুনা সংগ্রহ ডেস্ক', 'Collection', 'নমুনা সংগ্রহ'],
  ['Demo Phlebotomy Room', 'ডেমো রক্ত সংগ্রহ কক্ষ', 'Laboratory', 'ল্যাবরেটরি'],
  ['Demo Digital Radiography Suite', 'ডেমো ডিজিটাল রেডিওগ্রাফি বিভাগ', 'Imaging', 'ইমেজিং'],
  ['Demo ECG Station', 'ডেমো ইসিজি স্টেশন', 'Cardiology', 'হৃদ্‌রোগ'],
  ['Demo Consultation Room', 'ডেমো পরামর্শ কক্ষ', 'Consultation', 'পরামর্শ'],
  ['Demo Ultrasound Room', 'ডেমো আল্ট্রাসাউন্ড কক্ষ', 'Imaging', 'ইমেজিং'],
  ['Demo Patient Guidance Area', 'ডেমো রোগী নির্দেশনা স্থান', 'Facilities', 'সুবিধা'],
  ['Demo Laboratory Equipment', 'ডেমো ল্যাবরেটরি যন্ত্রপাতি', 'Laboratory', 'ল্যাবরেটরি'],
  ['Demo Accessible Entrance', 'ডেমো প্রবেশপথ', 'Facilities', 'সুবিধা'],
  ['Demo Report Collection Counter', 'ডেমো রিপোর্ট সংগ্রহ কাউন্টার', 'Patient Services', 'রোগী সেবা'],
  ['Demo Sample Processing Bench', 'ডেমো নমুনা প্রক্রিয়াকরণ টেবিল', 'Laboratory', 'ল্যাবরেটরি'],
  ['Demo Imaging Reception', 'ডেমো ইমেজিং রিসেপশন', 'Imaging', 'ইমেজিং'],
  ['Demo Health Checkup Area', 'ডেমো স্বাস্থ্য পরীক্ষা স্থান', 'Patient Services', 'রোগী সেবা'],
  ['Demo Waiting Lounge', 'ডেমো অপেক্ষার লাউঞ্জ', 'Facilities', 'সুবিধা'],
  ['Demo Consultation Signage', 'ডেমো পরামর্শ নির্দেশনা', 'Patient Services', 'রোগী সেবা'],
  ['Demo Quality Control Bench', 'ডেমো মান নিয়ন্ত্রণ টেবিল', 'Laboratory', 'ল্যাবরেটরি'],
];

const testimonialRows = [
  ['Demo Patient A', 'A fictional demo testimonial: the team explained the sample process clearly.', 'কাল্পনিক ডেমো মতামত: দলটি নমুনা সংগ্রহের প্রক্রিয়াটি পরিষ্কারভাবে বুঝিয়েছে।'],
  ['Demo Patient B', 'A fictional demo testimonial: booking information was easy to understand.', 'কাল্পনিক ডেমো মতামত: অ্যাপয়েন্টমেন্টের তথ্য সহজে বোঝা গেছে।'],
  ['Demo Patient C', 'A fictional demo testimonial: the report collection steps were straightforward.', 'কাল্পনিক ডেমো মতামত: রিপোর্ট সংগ্রহের ধাপগুলো সহজ ছিল।'],
  ['Demo Patient D', 'Fictional demo feedback: the test detail page was easy to follow.', 'কাল্পনিক ডেমো মতামত: পরীক্ষার তথ্য সহজে বোঝা গেছে।'],
  ['Demo Patient E', 'Fictional demo feedback: the bilingual information was clear.', 'কাল্পনিক ডেমো মতামত: দ্বিভাষিক তথ্য পরিষ্কার ছিল।'],
  ['Demo Patient F', 'Fictional demo feedback: the sample preparation steps were easy to find.', 'কাল্পনিক ডেমো মতামত: নমুনা প্রস্তুতির ধাপ সহজে পাওয়া গেছে।'],
  ['Demo Patient G', 'Fictional demo feedback: the department directory was helpful.', 'কাল্পনিক ডেমো মতামত: বিভাগ তালিকা সহায়ক ছিল।'],
  ['Demo Patient H', 'Fictional demo feedback: the service information was organized.', 'কাল্পনিক ডেমো মতামত: সেবার তথ্য গুছানো ছিল।'],
  ['Demo Patient I', 'Fictional demo feedback: the contact information was visible.', 'কাল্পনিক ডেমো মতামত: যোগাযোগের তথ্য সহজে দেখা গেছে।'],
  ['Demo Patient J', 'Fictional demo feedback: navigation between test categories was clear.', 'কাল্পনিক ডেমো মতামত: পরীক্ষার ক্যাটাগরিতে যাওয়া সহজ ছিল।'],
];

const faqRows = [
  ['How should I prepare for a diagnostic test?', 'Check the preparation instructions for the selected test. Some tests require fasting.', 'ডায়াগনস্টিক পরীক্ষার জন্য কীভাবে প্রস্তুতি নেব?', 'নির্বাচিত পরীক্ষার প্রস্তুতি নির্দেশনা দেখুন। কিছু পরীক্ষার আগে উপবাস প্রয়োজন।'],
  ['Can I ask about a doctor appointment by phone?', 'Yes. Use the appointment contact shown on the selected doctor profile. Demo phone numbers are not connected.', 'ফোনে কি চিকিৎসকের অ্যাপয়েন্টমেন্ট সম্পর্কে জানতে পারি?', 'হ্যাঁ। নির্বাচিত চিকিৎসকের প্রোফাইলে দেওয়া যোগাযোগের তথ্য ব্যবহার করুন। ডেমো নম্বরগুলো সংযুক্ত নয়।'],
  ['When will my report be ready?', 'Reporting time depends on the test and is shown on each demo test listing.', 'আমার রিপোর্ট কখন প্রস্তুত হবে?', 'রিপোর্টের সময় পরীক্ষা অনুযায়ী ভিন্ন হয় এবং প্রতিটি ডেমো পরীক্ষার পাতায় দেখানো আছে।'],
  ['Is home sample collection available?', 'The seeded home collection service is demonstration content only.', 'বাসায় নমুনা সংগ্রহ কি পাওয়া যায়?', 'তৈরি করা বাসায় নমুনা সংগ্রহ সেবাটি কেবল প্রদর্শনের জন্য।'],
  ['What are the center opening hours?', 'Demo hours are Saturday through Thursday, 8:00 AM to 8:00 PM. Friday is shown as closed.', 'কেন্দ্রের খোলার সময় কী?', 'ডেমো সময় শনিবার থেকে বৃহস্পতিবার সকাল ৮টা থেকে রাত ৮টা। শুক্রবার বন্ধ দেখানো হয়েছে।'],
  ['Do I need to book before visiting?', 'This demo site does not accept real bookings. Use the contact page to explore the form.', 'আসার আগে কি বুকিং দিতে হবে?', 'এই ডেমো সাইটে প্রকৃত বুকিং নেওয়া হয় না। ফর্ম দেখার জন্য যোগাযোগ পাতা ব্যবহার করুন।'],
  ['Which sample types are used?', 'Each fictional test listing includes a sample type where supported.', 'কোন ধরনের নমুনা নেওয়া হয়?', 'যেখানে সমর্থিত, প্রতিটি কাল্পনিক পরীক্ষার তালিকায় নমুনার ধরন দেওয়া আছে।'],
  ['Can I search by department?', 'Use the department filter on the demo doctor directory.', 'বিভাগ অনুযায়ী খুঁজতে পারি?', 'ডেমো চিকিৎসক তালিকার বিভাগ ফিল্টার ব্যবহার করুন।'],
  ['Are the listed test prices current?', 'No. All prices in this demo are fictional and for interface preview only.', 'তালিকার পরীক্ষার মূল্য কি বর্তমান?', 'না। ডেমোর সব মূল্য কাল্পনিক এবং কেবল ইন্টারফেস দেখানোর জন্য।'],
  ['How can I contact the center?', 'The phone and email values on this demo page are reserved placeholders and are not connected.', 'কেন্দ্রে যোগাযোগ করব কীভাবে?', 'ডেমো পাতার ফোন ও ইমেইল সংরক্ষিত স্থানধারক; এগুলো সংযুক্ত নয়।'],
  ['Are doctor profiles real?', 'No. All doctor profiles in this environment are fictional examples.', 'চিকিৎসকদের প্রোফাইল কি বাস্তব?', 'না। এই পরিবেশের সব চিকিৎসক প্রোফাইল কাল্পনিক উদাহরণ।'],
  ['What does a draft listing mean?', 'A draft is visible in Admin but is not intended for public listing.', 'খসড়া তালিকা বলতে কী বোঝায়?', 'খসড়া অ্যাডমিনে দেখা যায়, তবে জনসাধারণের তালিকায় দেখানোর জন্য নয়।'],
  ['Can I request a copy of my report?', 'Report delivery is not connected in this demo environment.', 'রিপোর্টের কপি কি চাইতে পারি?', 'এই ডেমো পরিবেশে রিপোর্ট সরবরাহ ব্যবস্থা সংযুক্ত নয়।'],
  ['Are the testimonials genuine?', 'No. Every testimonial is explicitly fictional demo text.', 'মতামতগুলো কি প্রকৃত?', 'না। প্রতিটি মতামত স্পষ্টভাবে কাল্পনিক ডেমো লেখা।'],
  ['How do I prepare for fasting tests?', 'Follow the instructions on the selected test and seek advice from a qualified clinician.', 'উপবাসের পরীক্ষার প্রস্তুতি কীভাবে নেব?', 'নির্বাচিত পরীক্ষার নির্দেশনা অনুসরণ করুন এবং যোগ্য চিকিৎসকের পরামর্শ নিন।'],
];

const messageRows = [
  ['Price inquiry', 'I would like to know the demo price and preparation instructions for CBC.', 'new'],
  ['Cardiology appointment', 'Could you share how a patient would request a demo cardiology appointment?', 'read'],
  ['Report collection', 'Please explain the fictional report collection process for a test.', 'resolved'],
  ['Home collection', 'Does the demo home sample collection service cover my area?', 'archived'],
  ['Opening hours', 'What are the demo center opening hours on Saturday?', 'new'],
  ['Ultrasound inquiry', 'I am asking about the demonstration ultrasound listing and reporting time.', 'read'],
  ['Appointment schedule', 'Where can I see the fictional doctor visiting schedule?', 'resolved'],
  ['Test preparation', 'Could you share the demo fasting instructions for a lipid profile?', 'archived'],
  ['Liver test price', 'Please show the demo liver function test price and report time.', 'new'],
  ['Thyroid test preparation', 'Does the fictional TSH listing require fasting?', 'read'],
  ['Children appointment', 'How would a parent find the demo pediatrician visiting days?', 'resolved'],
  ['Knee X-ray availability', 'I am looking at the fictional knee X-ray listing.', 'archived'],
  ['Department information', 'Where can I compare demo department descriptions?', 'new'],
  ['Women health test', 'Please explain the demo beta hCG listing preparation.', 'read'],
  ['Test category help', 'Which demo category contains imaging tests?', 'resolved'],
  ['Website language', 'How can I change the demo site from English to Bangla?', 'archived'],
  ['Contact form question', 'This is a demo message to exercise the Admin search and status filters.', 'new'],
  ['Preventive screening', 'I would like to see the demo preventive health package information.', 'read'],
  ['Gallery question', 'Are the gallery pictures connected to a real center?', 'resolved'],
  ['Service inquiry', 'Could you show the fictional digital report access service?', 'archived'],
];

const cmsRows = [
  ['demo-about-primecare', 'Demo: About PrimeCare', 'ডেমো: প্রাইমকেয়ার সম্পর্কে', 'about'],
  ['demo-patient-guide', 'Demo: Patient Guide', 'ডেমো: রোগী নির্দেশিকা', 'patient-guide'],
  ['demo-privacy-policy', 'Demo: Privacy Policy', 'ডেমো: গোপনীয়তা নীতি', 'privacy-policy'],
  ['demo-terms', 'Demo: Terms of Use', 'ডেমো: ব্যবহারের শর্তাবলি', 'terms'],
  ['demo-services-overview', 'Demo: Services Overview', 'ডেমো: সেবার পরিচিতি', 'custom'],
  ['demo-diagnostics-guide', 'Demo: Diagnostic Test Information', 'ডেমো: ডায়াগনস্টিক পরীক্ষা তথ্য', 'custom'],
  ['demo-home-collection-guide', 'Demo: Home Sample Collection', 'ডেমো: বাসায় নমুনা সংগ্রহ', 'custom'],
  ['demo-health-checkup-guide', 'Demo: Health Checkup Information', 'ডেমো: স্বাস্থ্য পরীক্ষা তথ্য', 'custom'],
];

const demoRoleRows = [
  { name: 'demo_content_editor', label: 'Demo Content Editor', description: 'Fictional demo role for content list and edit examples.', permissions: ['doctors.view', 'doctors.update', 'departments.view', 'tests.view', 'tests.update', 'services.view', 'pages.view', 'gallery.view', 'faqs.view', 'testimonials.view'] },
  { name: 'demo_message_coordinator', label: 'Demo Message Coordinator', description: 'Fictional demo role for message workflow examples.', permissions: ['contactMessages.view', 'contactMessages.update'] },
  { name: 'demo_read_only', label: 'Demo Read Only', description: 'Fictional demo role with read access to selected lists.', permissions: ['doctors.view', 'departments.view', 'tests.view', 'services.view', 'pages.view', 'gallery.view', 'faqs.view', 'testimonials.view'] },
];

const demoUserRows = [
  ['Amina Rahman', 'demo.user01@example.test', 'demo_content_editor', '+880000000101', false],
  ['Rafiq Hasan', 'demo.user02@example.test', 'demo_content_editor', '+880000000102', false],
  ['Nadia Karim', 'demo.user03@example.test', 'demo_content_editor', '+880000000103', false],
  ['Sajid Ahmed', 'demo.user04@example.test', 'demo_content_editor', '+880000000104', true],
  ['Farzana Noor', 'demo.user05@example.test', 'demo_content_editor', '+880000000105', false],
  ['Imran Kabir', 'demo.user06@example.test', 'demo_content_editor', '+880000000106', false],
  ['Tania Sultana', 'demo.user07@example.test', 'demo_content_editor', '+880000000107', false],
  ['Mahmud Alam', 'demo.user08@example.test', 'demo_message_coordinator', '+880000000108', false],
  ['Sadia Haque', 'demo.user09@example.test', 'demo_message_coordinator', '+880000000109', false],
  ['Omar Faruk', 'demo.user10@example.test', 'demo_message_coordinator', '+880000000110', true],
  ['Lamia Islam', 'demo.user11@example.test', 'demo_message_coordinator', '+880000000111', false],
  ['Shafin Chowdhury', 'demo.user12@example.test', 'demo_read_only', '+880000000112', false],
  ['Maliha Jahan', 'demo.user13@example.test', 'demo_read_only', '+880000000113', false],
  ['Nayeem Hossain', 'demo.user14@example.test', 'demo_read_only', '+880000000114', false],
  ['Rumana Akter', 'demo.user15@example.test', 'demo_read_only', '+880000000115', true],
];

const demoActivityRows = [
  ['create', 'doctor', 'Created fictional demo doctor profile.'], ['update', 'doctor', 'Updated fictional demo doctor profile.'],
  ['publish', 'doctor', 'Published fictional demo doctor profile.'], ['archive', 'doctor', 'Archived fictional demo doctor profile.'],
  ['create', 'department', 'Created fictional demo department.'], ['update', 'department', 'Updated fictional demo department.'],
  ['create', 'test', 'Created fictional demo diagnostic test.'], ['update', 'test', 'Updated fictional demo test information.'],
  ['publish', 'test', 'Published fictional demo diagnostic test.'], ['archive', 'test', 'Archived fictional demo test listing.'],
  ['create', 'testCategory', 'Created fictional demo test category.'], ['update', 'testCategory', 'Updated fictional demo category.'],
  ['create', 'service', 'Created fictional demo center service.'], ['publish', 'service', 'Published fictional demo service.'],
  ['update', 'homepage', 'Updated bilingual demo homepage sections.'], ['settings_change', 'settings', 'Updated local demo center settings.'],
  ['create', 'gallery', 'Added a local placeholder image to the demo gallery.'], ['update', 'gallery', 'Updated a fictional demo gallery caption.'],
  ['create', 'faq', 'Created a bilingual demo FAQ.'], ['publish', 'faq', 'Published a fictional demo FAQ.'],
  ['create', 'testimonial', 'Added an explicitly fictional demo testimonial.'], ['update', 'testimonial', 'Updated fictional demo testimonial copy.'],
  ['create', 'page', 'Created a fictional demo CMS page.'], ['publish', 'page', 'Published fictional demo CMS content.'],
  ['create', 'contactMessage', 'Received a fictional demo contact inquiry.'], ['status_change', 'contactMessage', 'Reviewed a fictional demo inquiry.'],
  ['role_change', 'user', 'Assigned a limited fictional demo role.'], ['status_change', 'user', 'Suspended a fictional demo user.'],
  ['permission_change', 'role', 'Updated a limited fictional demo role permission set.'], ['create', 'upload', 'Registered a local demo placeholder image.'],
];

function validated(result, label) {
  if (result?.error) throw new Error(`${label} validation failed: ${result.error}`);
  if (!result || !result.value) throw new Error(`${label} validation returned no value.`);
  return result.value;
}

async function upsertBySlug({ Model, Service, slug, payload, createValidator, updateValidator, actor, counts, module }) {
  const existing = await Model.findOne({ slug });
  if (existing && String(existing.createdBy) !== String(actor.id)) {
    throw new Error(`Refusing to update non-demo record with reserved demo slug: ${slug}`);
  }
  if (existing && matchesPayload(existing, payload)) {
    addCount(counts, 'reused', module);
    return existing;
  }
  if (existing) {
    addCount(counts, 'updated', module);
    return Service.update(String(existing._id), validated(updateValidator(payload), slug), actor);
  }
  addCount(counts, 'created', module);
  return Service.create(validated(createValidator(payload), slug), actor);
}

async function upsertByField({ Model, Service, filter, payload, createValidator, updateValidator, actor, label, counts, module }) {
  const existing = await Model.findOne(filter);
  if (existing && String(existing.createdBy) !== String(actor.id)) {
    throw new Error(`Refusing to update non-demo ${label} record.`);
  }
  if (existing && matchesPayload(existing, payload)) {
    addCount(counts, 'reused', module);
    return existing;
  }
  if (existing) {
    addCount(counts, 'updated', module);
    return Service.update(String(existing._id), validated(updateValidator(payload), label), actor);
  }
  addCount(counts, 'created', module);
  return Service.create(validated(createValidator(payload), label), actor);
}

function isUntouchedSettings(settings) {
  if (!settings) return true;
  const data = settings.toObject();
  const expectedMap = 'https://www.google.com/maps/search/?api=1&query=Kazi+Tower+60+SSK+Road+Feni+3900+Bangladesh';
  const defaultSocial = ['facebook', 'instagram', 'youtube', 'linkedin', 'x'].every((key) => !data.socialLinks?.[key]);
  return !data.updatedBy &&
    data.centerName === 'PrimeCare Health Solutions' &&
    data.address?.en === 'Kazi Tower, 60, SSK Road, Feni, 3900, Bangladesh' &&
    data.phone === '' && data.whatsapp === '' && data.email === '' &&
    (!data.openingHours || data.openingHours.length === 0) && defaultSocial &&
    !data.logo?.url && !data.favicon?.url && data.defaultLanguage === 'en' &&
    data.currency === 'BDT' && data.mapLink === expectedMap;
}

function isUntouchedHomepage(homepage) {
  if (!homepage) return true;
  const data = homepage.toObject();
  const empty = (value) => !value || value.length === 0;
  const expectedOrder = ['hero', 'featuredDoctors', 'featuredTests', 'services', 'whyChooseUs', 'facilities', 'gallery', 'testimonials', 'faq'];
  return !data.updatedBy &&
    data.hero?.title?.en === 'PrimeCare Health Solutions' &&
    data.hero?.subtitle?.en === 'Diagnostic care you can trust' &&
    data.hero?.description?.en === 'Accurate diagnostics and caring service in the heart of Feni.' &&
    data.hero?.ctaLink === '/contact' &&
    !data.hero?.image?.url &&
    JSON.stringify(data.sectionOrder || []) === JSON.stringify(expectedOrder) &&
    empty(data.featuredDoctors) && empty(data.featuredTests) && empty(data.services) &&
    empty(data.gallery) && empty(data.testimonials) && empty(data.faqs) &&
    empty(data.whyChooseUs) && empty(data.facilities);
}

async function run() {
  const { databaseName } = assertLocalDemoEnvironment();
  const { connectDatabase, disconnectDatabase } = await import('../Config/Database.js');
  const { RoleService } = await import('../Service/RoleService.js');
  const { UserRepository } = await import('../Repository/UserRepository.js');
  const { UserService } = await import('../Service/UserService.js');
  const { RoleRepository } = await import('../Repository/RoleRepository.js');
  const { auth, closeAuthDatabase } = await import('../Config/Auth.js');
  const { Department } = await import('../Models/DepartmentModel.js');
  const { Doctor } = await import('../Models/DoctorModel.js');
  const { TestCategory } = await import('../Models/TestCategoryModel.js');
  const { Test } = await import('../Models/TestModel.js');
  const { Service: ServiceModel } = await import('../Models/ServiceModel.js');
  const { Gallery } = await import('../Models/GalleryModel.js');
  const { Testimonial } = await import('../Models/TestimonialModel.js');
  const { Faq } = await import('../Models/FaqModel.js');
  const { Page } = await import('../Models/PageModel.js');
  const { ContactMessage } = await import('../Models/ContactMessageModel.js');
  const { Homepage } = await import('../Models/HomepageModel.js');
  const { Setting } = await import('../Models/SettingModel.js');
  const { ActivityLog } = await import('../Models/ActivityLogModel.js');
  const { DepartmentService } = await import('../Service/DepartmentService.js');
  const { DoctorService } = await import('../Service/DoctorService.js');
  const { TestCategoryService } = await import('../Service/TestCategoryService.js');
  const { TestService } = await import('../Service/TestService.js');
  const { ServiceService } = await import('../Service/ServiceService.js');
  const { GalleryService } = await import('../Service/GalleryService.js');
  const { TestimonialService } = await import('../Service/TestimonialService.js');
  const { FaqService } = await import('../Service/FaqService.js');
  const { PageService } = await import('../Service/PageService.js');
  const { ContactMessageService } = await import('../Service/ContactMessageService.js');
  const { HomepageService } = await import('../Service/HomepageService.js');
  const { SettingService } = await import('../Service/SettingService.js');
  const { ActivityLogService } = await import('../Service/ActivityLogService.js');
  const { validateCreateDepartment, validateUpdateDepartment } = await import('../Validation/DepartmentValidation.js');
  const { validateCreateDoctor, validateUpdateDoctor } = await import('../Validation/DoctorValidation.js');
  const { validateCreateTestCategory, validateUpdateTestCategory } = await import('../Validation/TestCategoryValidation.js');
  const { validateCreateTest, validateUpdateTest } = await import('../Validation/TestValidation.js');
  const { validateCreateService, validateUpdateService } = await import('../Validation/ServiceValidation.js');
  const { validateCreateGallery, validateUpdateGallery } = await import('../Validation/GalleryValidation.js');
  const { validateCreateTestimonial, validateUpdateTestimonial } = await import('../Validation/TestimonialValidation.js');
  const { validateCreateFaq, validateUpdateFaq } = await import('../Validation/FaqValidation.js');
  const { validateCreatePage, validateUpdatePage } = await import('../Validation/PageValidation.js');
  const { validateCreateContactMessage } = await import('../Validation/ContactMessageValidation.js');
  const { validateHomepageUpdate } = await import('../Validation/HomepageValidation.js');
  const { validateSettingUpdate } = await import('../Validation/SettingValidation.js');
  const { validateCreateRole } = await import('../Validation/RoleValidation.js');
  const { validateCreateUser } = await import('../Validation/UserValidation.js');

  let login;
  try {
    await connectDatabase();
    await RoleService.ensureDefaultRoles();
    const demoAdmin = await UserRepository.findByEmail(DEMO_EMAIL);
    if (!demoAdmin || !String(demoAdmin.role).split(',').map((role) => role.trim()).includes('super_admin')) {
      throw new Error('Create and verify the local demo Super Admin first with `npm run create:demo-admin`.');
    }
    const actor = { id: demoAdmin.id, name: demoAdmin.name, email: demoAdmin.email, role: demoAdmin.role };
    const password = await demoAdminPassword();
    if (!password) throw new Error('The ignored local demo credential file has no password. Run `npm run create:demo-admin` first.');
    login = await auth.api.signInEmail({ body: { email: DEMO_EMAIL, password } });
    if (!login?.token) throw new Error('The local demo Super Admin credentials could not be verified.');
    const request = { headers: { authorization: `Bearer ${login.token}` }, auth: { user: actor } };
    const counts = { created: {}, updated: {}, reused: {}, skipped: {} };

    const existingSettings = await Setting.findOne({ key: 'settings' });
    const settingsAreDemo = existingSettings && String(existingSettings.updatedBy || '') === String(actor.id) && existingSettings.email === 'demo-center@primecare.test';
    if (!settingsAreDemo && !isUntouchedSettings(existingSettings)) {
      throw new Error('Refusing to overwrite existing center settings. Clear/configure a dedicated local demo database first.');
    }
    const existingHomepage = await Homepage.findOne({ key: 'homepage' });
    const homepageIsDemo = existingHomepage && String(existingHomepage.updatedBy || '') === String(actor.id) && existingHomepage.hero?.title?.en === 'Trusted diagnostic care in Feni — local demo';
    if (!homepageIsDemo && !isUntouchedHomepage(existingHomepage)) {
      throw new Error('Refusing to overwrite existing homepage content. Clear/configure a dedicated local demo database first.');
    }

    const departments = new Map();
    const categories = new Map();
    const doctors = [];
    const tests = [];
    const services = [];
    const gallery = [];
    const testimonials = [];
    const faqs = [];
    const demoUsers = [];

    for (const row of demoRoleRows) {
      const existing = await RoleRepository.findByName(row.name);
      if (existing) {
        if (String(existing.createdBy || '') !== String(actor.id)) {
          throw new Error(`Refusing to use an unrelated role with reserved demo name: ${row.name}`);
        }
        if ((existing.permissions || []).includes('*') || (existing.permissions || []).some((permission) => ['settings.update', 'users.create', 'users.update', 'users.suspend', 'roles.create', 'roles.update', 'roles.delete'].includes(permission))) {
          throw new Error(`Demo role ${row.name} has elevated permissions; review it manually before seeding.`);
        }
        addCount(counts, 'reused', 'roles');
        continue;
      }
      await RoleService.createRole(validated(validateCreateRole(row), row.name), actor);
      addCount(counts, 'created', 'roles');
    }

    const demoRoleNames = new Set(demoRoleRows.map((row) => row.name));
    for (const [index, [name, email, role, phone, suspended]] of demoUserRows.entries()) {
      const existing = await UserRepository.findByEmail(email);
      if (existing) {
        if (existing.name !== name || existing.phone !== phone || !demoRoleNames.has(existing.role)) {
          throw new Error(`Refusing to change an unrelated user with reserved demo email: ${email}`);
        }
        demoUsers.push(existing);
        addCount(counts, 'reused', 'users');
        continue;
      }
      const payload = validated(validateCreateUser({
        name,
        email,
        role,
        phone,
        password: randomBytes(24).toString('base64url'),
      }), `Demo user ${index + 1}`);
      const created = await UserService.create(payload, request);
      if (suspended) await UserService.suspend(created.id, 'Demo account status example for local UI review.', request, actor);
      demoUsers.push(await UserService.get(created.id));
      addCount(counts, 'created', 'users');
    }

    for (const [slug, nameEn, nameBn, descEn, descBn] of departmentRows) {
      const item = await upsertBySlug({
        Model: Department,
        Service: DepartmentService,
        slug,
        payload: { slug, name: localized(nameEn, nameBn), description: localized(descEn, descBn), image: IMAGE('placeholder'), icon: 'activity', status: 'active', displayOrder: departments.size },
        createValidator: validateCreateDepartment,
        updateValidator: validateUpdateDepartment,
        actor,
        counts,
        module: 'departments',
      });
      departments.set(slug, item);
    }

    const categoryDepartment = {
      'demo-pathology': 'demo-medicine', 'demo-imaging': 'demo-medicine', 'demo-cardiac-tests': 'demo-cardiology',
      'demo-hormone': 'demo-gynecology', 'demo-microbiology': 'demo-medicine', 'demo-womens-health': 'demo-gynecology',
      'demo-preventive': 'demo-medicine', 'demo-neurology-tests': 'demo-neurology',
    };
    for (const [slug, nameEn, nameBn, descEn, descBn] of categoryRows) {
      const department = departments.get(categoryDepartment[slug]);
      const item = await upsertBySlug({
        Model: TestCategory,
        Service: TestCategoryService,
        slug,
        payload: { slug, name: localized(nameEn, nameBn), description: localized(descEn, descBn), departmentId: String(department._id), image: IMAGE('test'), icon: 'flask-conical', status: slug === 'demo-neurology-tests' ? 'inactive' : 'active', displayOrder: categories.size },
        createValidator: validateCreateTestCategory,
        updateValidator: validateUpdateTestCategory,
        actor,
        counts,
        module: 'categories',
      });
      categories.set(slug, item);
    }

    for (const [index, row] of doctorRows.entries()) {
      const department = departments.get(row.department);
      const payload = {
        slug: row.slug,
        name: row.name,
        department: String(department._id),
        designation: row.designation,
        qualification: row.qualification,
        specialization: row.specialization,
        biography: localized('Fictional doctor profile seeded for local Admin demonstration.', 'স্থানীয় অ্যাডমিন প্রদর্শনের জন্য তৈরি কাল্পনিক চিকিৎসক প্রোফাইল।'),
        experienceYears: row.experienceYears,
        registrationNumber: '',
        registrationCouncil: '',
        image: IMAGE('doctor'),
        visitingSchedule: row.days.map((day) => ({ day, startTime: '16:00', endTime: '20:00', room: `Demo Chamber ${index + 1}`, isAvailable: true })),
        appointmentPhone: '+880000000000',
        whatsapp: '+880000000000',
        email: `doctor${index + 1}@example.test`,
        featured: index < 4,
        status: index === 8 ? 'draft' : index === 9 ? 'archived' : 'published',
        displayOrder: index + 1,
      };
      doctors.push(await upsertBySlug({ Model: Doctor, Service: DoctorService, slug: row.slug, payload, createValidator: validateCreateDoctor, updateValidator: validateUpdateDoctor, actor, counts, module: 'doctors' }));
    }

    for (const [index, row] of testRows.entries()) {
      const [slug, nameEn, nameBn, categorySlug, price, sampleType, reportingTime, fastingRequired, fastingHours] = row;
      const category = categories.get(categorySlug);
      const payload = {
        slug,
        code: `DEMO-${String(index + 1).padStart(2, '0')}`,
        name: localized(nameEn, nameBn),
        category: String(category._id),
        price,
        discountPrice: null,
        description: localized('Fictional demonstration test listing. Confirm service availability with the center before booking.', 'কাল্পনিক ডেমো পরীক্ষার তালিকা। বুকিংয়ের আগে কেন্দ্রের সঙ্গে সেবার প্রাপ্যতা নিশ্চিত করুন।'),
        preparation: fastingRequired
          ? localized(`Demo preparation: fast for ${fastingHours} hours unless your clinician advises otherwise.`, `ডেমো প্রস্তুতি: চিকিৎসকের ভিন্ন নির্দেশ না থাকলে ${fastingHours} ঘণ্টা উপবাস করুন।`)
          : localized('Demo preparation: follow your clinician’s instructions and contact the center if you have questions.', 'ডেমো প্রস্তুতি: চিকিৎসকের নির্দেশনা অনুসরণ করুন এবং প্রশ্ন থাকলে কেন্দ্রে যোগাযোগ করুন।'),
        sampleType,
        reportingTime,
        fastingRequired,
        fastingHours,
        keywords: [nameEn.toLowerCase(), 'demo', 'feni'],
        featured: [0, 1, 2, 9].includes(index),
        status: index === testRows.length - 1 ? 'archived' : index === testRows.length - 2 ? 'draft' : 'published',
        displayOrder: index + 1,
      };
      tests.push(await upsertBySlug({ Model: Test, Service: TestService, slug, payload, createValidator: validateCreateTest, updateValidator: validateUpdateTest, actor, counts, module: 'tests' }));
    }

    for (const [index, [slug, titleEn, titleBn, descriptionEn, descriptionBn, image]] of serviceRows.entries()) {
      const payload = {
        slug,
        title: localized(titleEn, titleBn),
        shortDescription: localized(descriptionEn, descriptionBn),
        description: localized(`${descriptionEn} This is demonstration content; service availability is not real.`, `${descriptionBn} এটি প্রদর্শনের তথ্য; সেবার প্রকৃত প্রাপ্যতা বোঝায় না।`),
        image: IMAGE(image),
        icon: 'heart-pulse',
        status: index === serviceRows.length - 1 ? 'draft' : 'published',
        featured: index < 3,
        displayOrder: index + 1,
      };
      services.push(await upsertBySlug({ Model: ServiceModel, Service: ServiceService, slug, payload, createValidator: validateCreateService, updateValidator: validateUpdateService, actor, counts, module: 'services' }));
    }

    for (const [index, [titleEn, titleBn, categoryEn, categoryBn]] of galleryRows.entries()) {
      const payload = {
        title: localized(titleEn, titleBn),
        category: `Demo ${categoryEn}`,
        image: IMAGE(index % 2 ? 'gallery' : 'hero'),
        caption: localized('Local demo image placeholder; replace with a licensed facility photo.', 'স্থানীয় ডেমো ছবির স্থানধারক; ব্যবহারের অনুমতি থাকা প্রতিষ্ঠানের ছবি দিয়ে বদলান।'),
        displayOrder: index + 1,
        status: 'active',
      };
      gallery.push(await upsertByField({ Model: Gallery, Service: GalleryService, filter: { category: payload.category, 'title.en': titleEn }, payload, createValidator: validateCreateGallery, updateValidator: validateUpdateGallery, actor, label: titleEn, counts, module: 'gallery' }));
    }

    for (const [index, [name, messageEn, messageBn]] of testimonialRows.entries()) {
      const payload = { name, designation: localized('Fictional demo patient', 'কাল্পনিক ডেমো রোগী'), message: localized(messageEn, messageBn), rating: 5, image: IMAGE('placeholder'), isVisible: index < 9, displayOrder: index + 1 };
      testimonials.push(await upsertByField({ Model: Testimonial, Service: TestimonialService, filter: { name }, payload, createValidator: validateCreateTestimonial, updateValidator: validateUpdateTestimonial, actor, label: name, counts, module: 'testimonials' }));
    }

    for (const [index, [questionEn, answerEn, questionBn, answerBn]] of faqRows.entries()) {
      const payload = { question: localized(questionEn, questionBn), answer: localized(answerEn, answerBn), category: 'demo', displayOrder: index + 1, status: index === faqRows.length - 1 ? 'draft' : 'published' };
      faqs.push(await upsertByField({ Model: Faq, Service: FaqService, filter: { category: 'demo', 'question.en': questionEn }, payload, createValidator: validateCreateFaq, updateValidator: validateUpdateFaq, actor, label: questionEn, counts, module: 'faqs' }));
    }

    for (const [index, [slug, titleEn, titleBn, type]] of cmsRows.entries()) {
      const payload = {
        slug,
        title: localized(titleEn, titleBn),
        type,
        excerpt: localized('Fictional demonstration CMS content for local review.', 'স্থানীয় পর্যালোচনার জন্য কাল্পনিক ডেমো সিএমএস তথ্য।'),
        content: localized('This page contains fictional demonstration text only. Replace it with approved PrimeCare content before publishing a real website.', 'এই পাতায় কেবল কাল্পনিক ডেমো লেখা রয়েছে। বাস্তব ওয়েবসাইট প্রকাশের আগে অনুমোদিত প্রাইমকেয়ার তথ্য দিয়ে এটি বদলান।'),
        status: index === cmsRows.length - 1 ? 'draft' : 'published',
        displayOrder: index + 1,
      };
      await upsertBySlug({ Model: Page, Service: PageService, slug, payload, createValidator: validateCreatePage, updateValidator: validateUpdatePage, actor, counts, module: 'pages' });
    }

    for (const [index, [subject, message, status]] of messageRows.entries()) {
      const email = `demo.patient${String(index + 1).padStart(2, '0')}@example.test`;
      const existing = await ContactMessage.findOne({ email, subject: `Demo: ${subject}` });
      if (existing && (existing.name !== `Demo Patient ${String.fromCharCode(65 + index)}` || !existing.message.startsWith('Fictional local demonstration inquiry:'))) {
        throw new Error(`Refusing to reuse a non-demo contact message with reserved demo email: ${email}`);
      }
      if (!existing) {
        const payload = validated(validateCreateContactMessage({
          name: `Demo Patient ${String.fromCharCode(65 + index)}`,
          email,
          phone: `+8800000000${String(index + 1).padStart(2, '0')}`,
          subject: `Demo: ${subject}`,
          message: `Fictional local demonstration inquiry: ${message}`,
        }), `Demo contact message ${index + 1}`);
        const created = await ContactMessageService.create(payload, daysAgo(index * 3 + 1));
        if (status === 'read') await ContactMessageService.markRead(String(created._id));
        if (status === 'resolved') await ContactMessageService.markResolved(String(created._id));
        if (status === 'archived') await ContactMessageService.archive(String(created._id));
        addCount(counts, 'created', 'messages');
      } else {
        addCount(counts, 'reused', 'messages');
      }
    }

    await SettingService.getOrCreate();
    const demoSettings = {
      centerName: 'PrimeCare Health Solutions (Local Demo)',
      address: localized('Kazi Tower, 60, SSK Road, Feni, 3900, Bangladesh — local demo', 'কাজী টাওয়ার, ৬০, এসএসকে রোড, ফেনী, ৩৯০০, বাংলাদেশ — স্থানীয় ডেমো'),
      phone: '+880000000000',
      whatsapp: '+880000000000',
      email: 'demo-center@primecare.test',
      openingHours: [
        ...['saturday', 'sunday', 'monday', 'tuesday', 'wednesday', 'thursday'].map((day) => ({ day, open: '08:00', close: '20:00', closed: false })),
        { day: 'friday', open: '', close: '', closed: true },
      ],
      socialLinks: {
        facebook: 'https://example.test/primecare-demo',
        instagram: 'https://example.test/primecare-demo',
        youtube: '', linkedin: '', x: '',
      },
      logo: { url: 'http://localhost:3000/images/logo.svg', publicId: '' },
      favicon: { url: 'http://localhost:3000/images/logo.svg', publicId: '' },
      defaultLanguage: 'en',
      currency: 'BDT',
      mapLink: 'https://www.google.com/maps/search/?api=1&query=Kazi+Tower+60+SSK+Road+Feni+3900+Bangladesh',
    };
    await SettingService.update(validated(validateSettingUpdate(demoSettings), 'Demo settings'), actor);
    addCount(counts, 'updated', 'settings');

    const homepage = await HomepageService.getOrCreate();
    const homepagePayload = {
      hero: {
        title: localized('Trusted diagnostic care in Feni — local demo', 'ফেনীতে বিশ্বস্ত ডায়াগনস্টিক সেবা — স্থানীয় ডেমো'),
        subtitle: localized('Accurate tests. Thoughtful care.', 'নির্ভুল পরীক্ষা। যত্নশীল সেবা।'),
        description: localized('Explore a fictional PrimeCare diagnostic center experience. All doctors, prices, contact details and testimonials below are demo content.', 'কাল্পনিক প্রাইমকেয়ার ডায়াগনস্টিক সেবার অভিজ্ঞতা দেখুন। নিচের চিকিৎসক, মূল্য, যোগাযোগ ও মতামত ডেমো তথ্য।'),
        image: IMAGE('hero'),
        ctaLabel: localized('Browse diagnostic tests', 'ডায়াগনস্টিক পরীক্ষা দেখুন'),
        ctaLink: '/tests',
      },
      featuredDoctors: doctors.slice(0, 4).map((item) => String(item._id)),
      featuredTests: tests.filter((item) => item.featured).map((item) => String(item._id)),
      services: services.filter((item) => item.status === 'published').map((item) => String(item._id)),
      whyChooseUs: [
        ['Clear test guidance', 'ডেমো পরীক্ষার নির্দেশনা'],
        ['Bilingual information', 'দ্বিভাষিক তথ্য'],
        ['One place for diagnostic services', 'ডায়াগনস্টিক সেবার এক ঠিকানা'],
      ].map(([en, bn]) => ({ title: localized(en, bn), description: localized('Fictional demonstration content for preview only.', 'শুধু পূর্বরূপের জন্য কাল্পনিক ডেমো তথ্য।'), icon: 'check-circle' })),
      facilities: [
        ['Sample collection area', 'নমুনা সংগ্রহের স্থান'],
        ['Digital imaging suite', 'ডিজিটাল ইমেজিং বিভাগ'],
        ['Patient waiting space', 'রোগীদের অপেক্ষার স্থান'],
      ].map(([en, bn]) => ({ title: localized(en, bn), description: localized('Demo facility information. Verify real facilities before publication.', 'ডেমো সুবিধার তথ্য। প্রকাশের আগে প্রকৃত সুবিধা যাচাই করুন।'), icon: 'building-2' })),
      gallery: gallery.map((item) => String(item._id)),
      testimonials: testimonials.filter((item) => item.isVisible).map((item) => String(item._id)),
      faqs: faqs.filter((item) => item.status === 'published').map((item) => String(item._id)),
      sectionOrder: ['hero', 'featuredDoctors', 'featuredTests', 'services', 'whyChooseUs', 'facilities', 'gallery', 'testimonials', 'faq'],
      status: 'published',
    };
    await HomepageService.update(validated(validateHomepageUpdate(homepagePayload), 'Demo homepage'), actor);
    addCount(counts, 'updated', 'homepage');

    for (const [index, [action, resource, description]] of demoActivityRows.entries()) {
      const resourceId = `demo-activity-${String(index + 1).padStart(2, '0')}`;
      const existingLog = await ActivityLog.findOne({ resource, resourceId });
      if (existingLog && existingLog.metadata?.demo !== true) {
        throw new Error(`Refusing to reuse a non-demo activity record with reserved identifier: ${resourceId}`);
      }
      if (existingLog) {
        addCount(counts, 'reused', 'activityLogs');
        continue;
      }
      const selectedUser = demoUsers[index % Math.max(demoUsers.length, 1)];
      const logActor = selectedUser
        ? { id: selectedUser.id, name: selectedUser.name, email: selectedUser.email, role: selectedUser.role }
        : actor;
      await ActivityLogService.record(logActor, {
        action,
        resource,
        resourceId,
        description,
        metadata: { demo: true, sequence: index + 1 },
        createdAt: daysAgo(index * 2 + 1),
      });
      addCount(counts, 'created', 'activityLogs');
    }

    if (!(await ActivityLog.findOne({ actorId: actor.id, resource: 'demo-seed', resourceId: 'primecare-demo-v2' }))) {
      await ActivityLogService.record(actor, {
        action: 'create',
        resource: 'demo-seed',
        resourceId: 'primecare-demo-v2',
        description: 'Seeded or refreshed local PrimeCare demo content.',
        metadata: { demo: true, version: 2 },
      });
    }

    console.log(`Local demo data is ready in database "${databaseName}".`);
    for (const action of ['created', 'updated', 'reused', 'skipped']) {
      console.log(`${action}: ${Object.entries(counts[action]).map(([module, count]) => `${module} ${count}`).join(', ') || 'none'}`);
    }
    console.log('Demo totals: 10 doctors, 8 departments, 25 tests, 8 categories, 10 services, 20 gallery items, 10 testimonials, 15 FAQs, 8 CMS pages, 20 contact messages, 15 demo users, 3 custom roles, 30 audit examples.');
    console.log('All demo content uses fictional names, reserved .test emails, and local placeholder imagery.');
  } finally {
    if (login?.token) {
      await auth.api.signOut({ headers: { authorization: `Bearer ${login.token}` } }).catch(() => {});
    }
    await disconnectDatabase().catch(() => {});
    await closeAuthDatabase().catch(() => {});
  }
}

try {
  await run();
} catch (error) {
  console.error(`Demo data seeding failed: ${error?.message || 'Unexpected error.'}`);
  process.exitCode = 1;
}
