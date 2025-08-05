const { Telegraf } = require('telegraf');
const { google } = require('googleapis');
require('dotenv').config();
const express = require('express');

// 1. ตั้งค่า Telegraf Bot
const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

// 2. ตั้งค่า Google Sheets API
const auth = new google.auth.JWT({
  email: process.env.CLIENT_EMAIL,
  key: process.env.PRIVATE_KEY.replace(/\\n/g, '\n'),
  scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly'],
});
const sheets = google.sheets({ version: 'v4', auth });

// 3. กำหนด Spreadsheet ID และ Range ที่ต้องการค้นหา
const SPREADSHEET_ID = process.env.GOOGLE_SHEET_ID;
const SHEET_RANGE = 'Sheet1!A:F'; 

/**
 * ฟังก์ชันสำหรับค้นหาข้อความใน Google Sheet
 * @param {string} searchText - ข้อความที่ต้องการค้นหา
 */
async function searchInSheet(searchText) {
  try {
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId: SPREADSHEET_ID,
      range: SHEET_RANGE,
    });

    const rows = response.data.values;
    if (!rows || rows.length === 0) {
      return [];
    }

    const searchResults = rows.filter((row) => {
      return row.some((cell) => typeof cell === 'string' && cell.toLowerCase().includes(searchText.toLowerCase()));
    });
    
    return searchResults;

  } catch (err) {
    console.error('The API returned an error:', err);
    throw err;
  }
}

/**
 * ฟังก์ชันสำหรับ escape ตัวอักษรพิเศษใน MarkdownV2
 * @param {string} text - ข้อความที่ต้องการ escape
 * @returns {string} - ข้อความที่ escape แล้ว
 */
function escapeMarkdownV2(text) {
    if (typeof text !== 'string') {
        return text;
    }
    const specialChars = /[_*\[\]()~`>#+-=|{}.!\\]/g;
    return text.replace(specialChars, '\\$&');
}

// ตั้งค่า Event Listener สำหรับคำสั่ง /start
bot.start((ctx) => ctx.reply('สวัสดีครับ! กรุณาส่งข้อความที่ต้องการค้นหาใน Google Sheets มาได้เลยครับ'));

// ตั้งค่า Event Listener สำหรับรับข้อความทั่วไป
bot.on('text', async (ctx) => {
  const searchText = ctx.message.text;

  await ctx.replyWithChatAction('typing');

  const results = await searchInSheet(searchText);

  if (results.length > 0) {
    // วนลูปสำหรับแต่ละผลลัพธ์ที่เจอ
    for (const row of results) {
      const valueE = escapeMarkdownV2(row[4] || '-');
      const valueC = escapeMarkdownV2(row[2] || '-');
      const valueF = escapeMarkdownV2(row[5] || '-');

      // สร้างข้อความที่จะแสดง
      let replyText = `*ห้องไลน์:* \n\n${valueE}\n`;
      replyText += `*IDLINE:* ${valueC}\n*ทางเข้าเล่น:*\n${valueF}`;

      // ส่งข้อความโดยไม่มีปุ่ม
      ctx.replyWithMarkdownV2(replyText, {
        disable_web_page_preview: true
      });
    }

  } else {
    ctx.reply(`ไม่พบข้อมูลที่ตรงกับ "${searchText}"`);
  }
});

// *** ลบส่วนของการจัดการปุ่ม bot.on('callback_query', ...) ออกไปแล้ว ***

// *** แทนที่ bot.launch() ที่มีอยู่เดิมด้วยโค้ดด้านล่างนี้ทั้งหมด ***

// เพิ่มโค้ดส่วนนี้เพื่อเปิดพอร์ตสำหรับ Render
const app = express();
const port = process.env.PORT || 3000;

// สร้าง Route ง่ายๆ เพื่อให้ Render ตรวจสอบได้ว่า Service ทำงานอยู่
app.get('/', (req, res) => {
  res.send('Telegram bot is running!');
});

// 4. เริ่มการทำงานของบอทและ Web Server
bot.launch(); // เริ่มบอท
app.listen(port, () => { // เริ่ม Web Server
  console.log(`Server is running on port ${port}`);
});

// การจัดการ graceful shutdown
process.once('SIGINT', () => {
    bot.stop('SIGINT');
    console.log('Shutting down server...');
    process.exit();
});
process.once('SIGTERM', () => {
    bot.stop('SIGTERM');
    console.log('Shutting down server...');
    process.exit();
});

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));
