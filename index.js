import express from 'express';
import https from 'https';

const app = express();
app.use(express.json());

// CallMeBot WhatsApp API - 100% Free
async function sendWhatsAppMessage(phone, message) {
  const apiKey = process.env.CALLMEBOT_API_KEY;
  
  if (!apiKey) {
    throw new Error('❌ CALLMEBOT_API_KEY not configured. Please add it in Render environment variables.');
  }
  
  // Clean phone number - remove any spaces, dashes, or + symbols
  const cleanPhone = phone.replace(/[\s\-\+]/g, '');
  
  // For Indian numbers: If starts with 91, keep it. Otherwise add 91
  const formattedPhone = cleanPhone.startsWith('91') ? cleanPhone : `91${cleanPhone}`;
  
  // URL encode the message
  const encodedMessage = encodeURIComponent(message);
  
  const url = `https://api.callmebot.com/whatsapp.php?phone=${formattedPhone}&text=${encodedMessage}&apikey=${apiKey}`;
  
  return new Promise((resolve, reject) => {
    https.get(url, (res) => {
      let data = '';
      
      res.on('data', (chunk) => {
        data += chunk;
      });
      
      res.on('end', () => {
        if (data.includes('Message queued') || data.includes('successfully')) {
          resolve({ success: true, response: data });
        } else {
          reject(new Error(`CallMeBot error: ${data}`));
        }
      });
    }).on('error', (err) => {
      reject(err);
    });
  });
}

// Endpoint to send reminder messages
app.post('/send-reminder', async (req, res) => {
  try {
    const { phone, name, renewal_date, amount } = req.body;
    
    console.log(`\n📤 Sending reminder to: ${name}`);
    console.log(`📱 Phone: ${phone}`);
    
    const message = `Hi ${name},

🔔 *Renewal Reminder*

Your subscription renewal is due on *${renewal_date}*

Amount Due: ₹${amount}

Please renew to continue our services.

Thank you! 🙏`;

    const result = await sendWhatsAppMessage(phone, message);
    
    console.log(`✅ Message sent successfully to ${name}`);
    
    res.json({ 
      success: true, 
      message: 'Message sent', 
      recipient: name,
      phone: phone
    });
    
  } catch (error) {
    console.error(`❌ Error sending message:`, error.message);
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

// Health check endpoint
app.get('/', (req, res) => {
  const apiKeyConfigured = !!process.env.CALLMEBOT_API_KEY;
  
  res.json({ 
    status: 'running',
    service: 'WhatsApp Reminder Bot (CallMeBot)',
    apiKeyConfigured: apiKeyConfigured,
    timestamp: new Date().toISOString(),
    message: apiKeyConfigured 
      ? '✅ Bot is ready to send messages' 
      : '⚠️  Please configure CALLMEBOT_API_KEY in environment variables'
  });
});

// Ping endpoint (for keeping service alive)
app.get('/ping', (req, res) => {
  res.json({ 
    status: 'pong', 
    time: new Date().toISOString() 
  });
});

// Test endpoint (for manual testing)
app.post('/test', async (req, res) => {
  try {
    const { phone } = req.body;
    
    if (!phone) {
      return res.status(400).json({ error: 'Phone number required' });
    }
    
    const testMessage = '🤖 This is a test message from your WhatsApp Reminder Bot. Setup successful!';
    
    await sendWhatsAppMessage(phone, testMessage);
    
    res.json({ 
      success: true, 
      message: 'Test message sent successfully!' 
    });
    
  } catch (error) {
    res.status(500).json({ 
      success: false, 
      error: error.message 
    });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, '0.0.0.0', () => {
  console.log('\n' + '='.repeat(60));
  console.log('🚀 WhatsApp Reminder Bot - CallMeBot (FREE)');
  console.log('='.repeat(60));
  console.log(`📡 Server running on port: ${PORT}`);
  console.log(`📱 Service: Unlimited free WhatsApp messages`);
  console.log(`🔑 API Key configured: ${process.env.CALLMEBOT_API_KEY ? '✅ Yes' : '❌ No - Please add it!'}`);
  console.log('='.repeat(60) + '\n');
});