const nodemailer = require('nodemailer');
require('dotenv').config();

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS
  }
});

async function sendEmail(to, course) {
  await transporter.sendMail({
    from: `"CertiNotifier" <${process.env.EMAIL_USER}>`,
    to,
    subject: `🎓 Certificate Alert: ${course.title}`,
    text: `Good news! The course "${course.title}" is available now at ${course.link}`
  });
}

module.exports = { sendEmail };
