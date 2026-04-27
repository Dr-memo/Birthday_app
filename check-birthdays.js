const https = require('https');

// ─── 3 Birthday Messages (one picked at random) ───────────────────────────────
const MESSAGES = [
  "May this day be full of joy and laughter! 🎉",
  "May God bless you abundantly this year! 🙏",
  "May this new year of your life bring you endless happiness! ✨"
];

// ─── Helper: pick a random message ────────────────────────────────────────────
function randomMessage() {
  return MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
}

// ─── Helper: send Telegram photo message ──────────────────────────────────────
function sendTelegramPhoto(botToken, chatId, photoUrl, caption) {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({
      chat_id: chatId,
      photo: photoUrl,
      caption: caption,
      parse_mode: 'HTML'
    });

    const options = {
      hostname: 'api.telegram.org',
      path: `/bot${botToken}/sendPhoto`,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });

    req.on('error', reject);
    req.write(body);
    req.end();
  });
}

// ─── Helper: fetch Netlify form submissions ────────────────────────────────────
function fetchNetlifySubmissions(siteId, formName, token) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'api.netlify.com',
      path: `/api/v1/sites/${siteId}/forms/${formName}/submissions?access_token=${token}`,
      method: 'GET'
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(JSON.parse(data)));
    });

    req.on('error', reject);
    req.end();
  });
}

// ─── Main Handler ──────────────────────────────────────────────────────────────
exports.handler = async function () {
  const BOT_TOKEN    = process.env.TELEGRAM_BOT_TOKEN;
  const CHAT_ID      = process.env.TELEGRAM_CHAT_ID;
  const NETLIFY_TOKEN = process.env.NETLIFY_ACCESS_TOKEN;
  const SITE_ID      = process.env.NETLIFY_SITE_ID;

  // Get today's day and month (Nigeria time UTC+1)
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Africa/Lagos' }));
  const todayMonth = now.getMonth() + 1;
  const todayDay   = now.getDate();

  console.log(`Checking birthdays for: ${todayDay}/${todayMonth}`);

  try {
    // Fetch all form submissions
    const submissions = await fetchNetlifySubmissions(SITE_ID, 'birthday-form', NETLIFY_TOKEN);

    if (!Array.isArray(submissions) || submissions.length === 0) {
      console.log('No submissions found.');
      return { statusCode: 200, body: 'No submissions found.' };
    }

    let sent = 0;

    for (const sub of submissions) {
      const { name, birthday, photo_url } = sub.data;

      if (!birthday) continue;

      const bday = new Date(birthday);
      const bdayMonth = bday.getMonth() + 1;
      const bdayDay   = bday.getDate();

      if (bdayMonth === todayMonth && bdayDay === todayDay) {
        const msg = randomMessage();
        const caption =
          `🎂 <b>Happy Birthday ${name}!</b>\n\n` +
          `From the FECAMDS Family, wishing you a very Happy Birthday!\n` +
          `${msg}\n\n` +
          `<i>Jesus loves you and FECAMDS cares ❤️</i>`;

        await sendTelegramPhoto(BOT_TOKEN, CHAT_ID, photo_url, caption);
        console.log(`Birthday message sent for: ${name}`);
        sent++;
      }
    }

    return {
      statusCode: 200,
      body: `Done. ${sent} birthday message(s) sent.`
    };

  } catch (err) {
    console.error('Error:', err);
    return { statusCode: 500, body: 'Error checking birthdays.' };
  }
};

// ─── Schedule: every day at 5AM Nigeria time (4AM UTC) ────────────────────────
exports.config = {
  schedule: "0 4 * * *"
};
