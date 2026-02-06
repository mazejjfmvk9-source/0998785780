// خادم Node.js مع MongoDB لحفظ بيانات الشهادات
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
require('dotenv').config();
const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(express.static('.'));

// =================================================================
// ===== MongoDB Schema وModel =====
// =================================================================
const certificateSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  registrationNumber: { type: String, required: true, index: true },
  studentName: { type: String, required: true },
  studentCategory: { type: String, required: true },
  certificationNumber: String,
  certificationType: String,
  completionDate: String,
  certificateLink: String,
  grade: String,
  hours: String,
  image: { type: String }, // Base64 encoded image
  savedAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const Certificate = mongoose.model('Certificate', certificateSchema);

// =================================================================
// ===== اتصال MongoDB =====
// =================================================================
const mongoURL = process.env.MONGODB_URI || 'mongodb://localhost:27017/certificates';

mongoose.connect(mongoURL, {
  useNewUrlParser: true,
  useUnifiedTopology: true
})
.then(() => {
  console.log('✅ تم الاتصال بـ MongoDB بنجاح');
})
.catch(err => {
  console.error('❌ فشل الاتصال بـ MongoDB:', err.message);
  // في حالة الفشل، سنحاول الاتصال مجددًا كل 5 ثوانٍ
  setTimeout(() => {
    mongoose.connect(mongoURL);
  }, 5000);
});

// حفظ شهادة جديدة أو تحديثها
app.post('/api/certificates/save', async (req, res) => {
  try {
    const { registrationNumber, studentName, studentCategory, certification, image, id } = req.body;
    
    if (!registrationNumber || !studentName || !studentCategory) {
      return res.status(400).json({ error: 'بيانات ناقصة - يجب تحديد رقم القيد والاسم والفئة' });
    }
    
    // استخدم ID المرسل أو أنشئ واحداً جديداً
    const certId = id || Date.now().toString();
    
    // البيانات التي سيتم حفظها
    const certData = {
      id: certId,
      registrationNumber,
      studentName,
      studentCategory,
      ...certification,
      image: image || null,
      savedAt: new Date(),
      updatedAt: new Date()
    };
    
    // ابحث عن الشهادة وحدثها أو أنشئ واحدة جديدة
    let certificate = await Certificate.findOneAndUpdate(
      { id: certId },
      certData,
      { new: true, upsert: true }
    );
    
    console.log(`✅ تم حفظ/تحديث الشهادة: ${certId}`);
    
    res.json({
      success: true,
      message: 'تم حفظ الشهادة بنجاح',
      id: certId,
      certificate
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في حفظ الشهادة' });
  }
});

// جلب قائمة الشهادات
app.get('/api/certificates/list', async (req, res) => {
  try {
    const certificates = await Certificate.find().select('-image'); // exclude images for performance
    res.json(certificates);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في جلب الشهادات' });
  }
});

// جلب شهادة محددة
app.get('/api/certificates/:id', async (req, res) => {
  try {
    const certificate = await Certificate.findOne({ id: req.params.id });
    if (certificate) {
      res.json(certificate);
    } else {
      res.status(404).json({ error: 'الشهادة غير موجودة' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في جلب الشهادة' });
  }
});

// تحميل صورة الشهادة
app.get('/api/certificates/image/:id', async (req, res) => {
  try {
    const certificate = await Certificate.findOne({ id: req.params.id });
    
    if (certificate && certificate.image) {
      // إذا كانت الصورة بصيغة Base64
      if (certificate.image.includes(',')) {
        const base64Data = certificate.image.split(',')[1];
        const imageBuffer = Buffer.from(base64Data, 'base64');
        res.setHeader('Content-Type', 'image/png');
        res.send(imageBuffer);
      } else {
        const imageBuffer = Buffer.from(certificate.image, 'base64');
        res.setHeader('Content-Type', 'image/png');
        res.send(imageBuffer);
      }
    } else {
      res.status(404).json({ error: 'الصورة غير موجودة' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في تحميل الصورة' });
  }
});

// البحث عن شهادة برقم القيد
app.get('/api/certificates/search/byRegNumber/:regNum', async (req, res) => {
  try {
    const regNum = req.params.regNum;
    const certificate = await Certificate.findOne({ registrationNumber: regNum });
    
    if (certificate) {
      res.json(certificate);
    } else {
      res.status(404).json({ error: 'الشهادة غير موجودة' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في البحث عن الشهادة' });
  }
});

// حذف شهادة
app.delete('/api/certificates/:id', async (req, res) => {
  try {
    const result = await Certificate.deleteOne({ id: req.params.id });
    
    if (result.deletedCount > 0) {
      res.json({ success: true, message: 'تم حذف الشهادة بنجاح' });
    } else {
      res.status(404).json({ error: 'الشهادة غير موجودة' });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'خطأ في حذف الشهادة' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🎓 خادم الشهادات يعمل على المنفذ ${PORT}`);
  console.log(`� تم الاتصال بـ MongoDB بنجاح`);
});
