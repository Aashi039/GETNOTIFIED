const express = require("express");
const path = require("path");
require("dotenv").config();
const admin = require("./firebase"); 
const axios = require("axios");
const nodemailer = require("nodemailer");
const cron = require("node-cron");
const cheerio = require("cheerio");


const app = express();
const PORT = process.env.PORT || 3000;

// Serve static files from public folder
app.use(express.static(path.join(__dirname, "../public")));
app.use(express.urlencoded({ extended: true }));

// Route for Home
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "../public/index.html"));
});

// Submit route for user input
app.post("/submit", async (req, res) => {
  const { career, email } = req.body;
  console.log("New Interest Submitted:", career, email);

  try {
    await admin.firestore().collection("interests").add({
      career,
      email,
      timestamp: admin.firestore.FieldValue.serverTimestamp(),
    });

    console.log("✅ Data saved to Firestore");

    res.send(`<h2>Thanks! We'll notify you about <b>${career}</b> certifications at <b>${email}</b>.</h2><a href="/">Go Back</a>`);
  } catch (error) {
    console.error("❌ Failed to save to Firestore:", error);
    res.status(500).send("Something went wrong. Please try again.");
  }
});

// Admin Dashboard
app.get("/admin", async (req, res) => {
  if (req.query.key !== process.env.ADMIN_KEY) {
    return res.status(401).send("Unauthorized");
  }

  const snapshot = await admin.firestore().collection("interests").get();
  const submissions = snapshot.docs.map(doc => doc.data());

  const total = submissions.length;
  const interestsCount = {};

  submissions.forEach(sub => {
    const key = sub.career.toLowerCase();
    interestsCount[key] = (interestsCount[key] || 0) + 1;
  });

  const interestsList = Object.entries(interestsCount)
    .map(([career, count]) => `<li>${career}: ${count}</li>`)
    .join("");

  res.send(`
    <h1>📊 Admin Dashboard</h1>
    <p><strong>Total Interests:</strong> ${total}</p>
    <ul>${interestsList}</ul>
    <a href="/">Go Back</a>
  `);
});

// Email Notification Setup
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendEmailNotification(email, recommendations) {
  const htmlList = recommendations.map(course => `<li><a href="${course.link}" target="_blank">${course.title}</a></li>`).join("");

  const mailOptions = {
    from: process.env.EMAIL_USER,
    to: email,
    subject: "🎓 New Free/Discounted Certifications for You!",
    html: `<h3>Based on your interest, here are some new certifications:</h3><ul>${htmlList}</ul>`
  };

  await transporter.sendMail(mailOptions);
}

//fetchrecommendation
// async function fetchRecommendations(career) {
//   try {
//     const response = await axios.get(
//       "https://udemy-paid-courses-for-free.p.rapidapi.com/free-courses",
//       {
//         headers: {
//           "X-RapidAPI-Key": process.env.RAPIDAPI_KEY,
//           "X-RapidAPI-Host": "udemy-paid-courses-for-free.p.rapidapi.com"
//         }
//       }
//     );

//     const courses = response.data; // array of courses
//     // Filter by career keyword
//     const matches = courses.filter(course =>
//       course.title.toLowerCase().includes(career)
//     );

//     // Map to usable format
//     return matches.map(c => ({
//       title: c.title,
//       link: c.url,
//     }));

//   } catch (err) {
//     console.error("❌ Udemy API error:", err.message);
//     return [];
//   }
// }
async function fetchCoursera(career) {
  try {
    const res = await axios.get(`https://www.coursera.org/search?query=${encodeURIComponent(career)}`);
    const $ = cheerio.load(res.data);
    const courses = [];

    $(".ais-InfiniteHits-item h2").each((i, el) => {
      if (i >= 5) return false; // limit results
      const title = $(el).text().trim();
      const link = "https://www.coursera.org" + $(el).parent().attr("href");
      courses.push({ title, link });
    });

    return courses;
  } catch (err) {
    console.error("❌ Coursera scrape failed:", err.message);
    return [];
  }
}


// Cron Job to Check Certifications Every Hour
cron.schedule("0 * * * *", async () => {
  console.log("🔍 Checking for certifications...");

  const usersSnapshot = await admin.firestore().collection("interests").get();
  const users = usersSnapshot.docs.map(doc => doc.data());

  for (const user of users) {
    const career = user.career.toLowerCase();
    const email = user.email;

    const recommendations = await fetchCoursera(career);
    if (recommendations.length > 0) {
      await sendEmailNotification(email, recommendations);
      console.log(`📬 Sent to ${email}`);
    }
  }
});

app.listen(PORT, () => {
  console.log(`🚀 Server running at http://localhost:${PORT}`);
});
(async () => {
  const usersSnapshot = await admin.firestore().collection("interests").get();
  const users = usersSnapshot.docs.map(doc => doc.data());

  for (const user of users) {
    const career = user.career.toLowerCase();
    const email = user.email;

    const udemy = [];
    const coursera = await fetchCoursera(career);
    const recommendations = [...udemy, ...coursera];

    if (recommendations.length > 0) {
      await sendEmailNotification(email, recommendations);
      console.log(`📬 Sent to ${email}`);
    }
  }
})();
