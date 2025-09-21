const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = 3000;
const DATA_FILE = 'users.json';

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('.'));

// Veritabanı dosyasını kontrol et ve oluştur
async function initDatabase() {
    try {
        await fs.access(DATA_FILE);
    } catch {
        await fs.writeFile(DATA_FILE, JSON.stringify([]), 'utf8');
    }
}

// Kullanıcıları oku
async function getUsers() {
    const data = await fs.readFile(DATA_FILE, 'utf8');
    return JSON.parse(data);
}

// Kullanıcıları kaydet
async function saveUsers(users) {
    await fs.writeFile(DATA_FILE, JSON.stringify(users, null, 2), 'utf8');
}

// MAC adresi doğrulama
function isValidMacAddress(mac) {
    const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}([0-9A-Fa-f]{2})$/;
    return macRegex.test(mac);
}

// API Routes
// Kullanıcı kaydı
app.post('/api/register', async (req, res) => {
    try {
        const { macAddress, m3uUrl } = req.body;
        
        // Validasyon
        if (!macAddress || !m3uUrl) {
            return res.status(400).json({ error: 'MAC adresi ve M3U URL zorunludur!' });
        }
        
        if (!isValidMacAddress(macAddress)) {
            return res.status(400).json({ error: 'Geçersiz MAC adresi formatı!' });
        }
        
        // Kullanıcıları oku
        const users = await getUsers();
        
        // MAC adresi kontrolü
        const existingUser = users.find(u => u.macAddress === macAddress);
        if (existingUser) {
            return res.status(400).json({ error: 'Bu MAC adresi zaten kayıtlı!' });
        }
        
        // Yeni kullanıcı oluştur
        const newUser = {
            id: uuidv4(),
            macAddress,
            m3uUrl,
            createdAt: new Date().toISOString()
        };
        
        // Kaydet
        users.push(newUser);
        await saveUsers(users);
        
        res.status(201).json({ message: 'Kullanıcı başarıyla kaydedildi!', user: newUser });
    } catch (error) {
        console.error('Kayıt hatası:', error);
        res.status(500).json({ error: 'Sunucu hatası!' });
    }
});

// Tüm kullanıcıları getir
app.get('/api/users', async (req, res) => {
    try {
        const users = await getUsers();
        res.json(users);
    } catch (error) {
        console.error('Listeleme hatası:', error);
        res.status(500).json({ error: 'Sunucu hatası!' });
    }
});

// MAC adresine göre kullanıcı getir
app.get('/api/users/:mac', async (req, res) => {
    try {
        const { mac } = req.params;
        const users = await getUsers();
        const user = users.find(u => u.macAddress === mac);
        
        if (!user) {
            return res.status(404).json({ error: 'Kullanıcı bulunamadı!' });
        }
        
        res.json(user);
    } catch (error) {
        console.error('Kullanıcı getirme hatası:', error);
        res.status(500).json({ error: 'Sunucu hatası!' });
    }
});

// Kullanıcı sil
app.delete('/api/users/:id', async (req, res) => {
    try {
        const { id } = req.params;
        const users = await getUsers();
        const filteredUsers = users.filter(u => u.id !== id);
        
        if (users.length === filteredUsers.length) {
            return res.status(404).json({ error: 'Kullanıcı bulunamadı!' });
        }
        
        await saveUsers(filteredUsers);
        res.json({ message: 'Kullanıcı başarıyla silindi!' });
    } catch (error) {
        console.error('Silme hatası:', error);
        res.status(500).json({ error: 'Sunucu hatası!' });
    }
});

// M3U listesini getir (IPTV uygulaması için)
app.get('/api/m3u/:mac', async (req, res) => {
    try {
        const { mac } = req.params;
        const users = await getUsers();
        const user = users.find(u => u.macAddress === mac);
        
        if (!user) {
            return res.status(404).json({ error: 'Kullanıcı bulunamadı!' });
        }
        
        res.json({ m3uUrl: user.m3uUrl });
    } catch (error) {
        console.error('M3U getirme hatası:', error);
        res.status(500).json({ error: 'Sunucu hatası!' });
    }
});

// Sunucuyu başlat
app.listen(PORT, async () => {
    await initDatabase();
    console.log(`Sunucu http://localhost:${PORT} adresinde çalışıyor`);
});