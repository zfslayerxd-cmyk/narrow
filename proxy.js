// Ini adalah file SERVER (Node.js/Express) yang HARUS DIJALANKAN SECARA TERPISAH.
// Anda perlu menginstal Node.js, dan paket 'express' serta 'axios'.

const express = require('express');
const axios = require('axios'); // Digunakan untuk membuat permintaan HTTP
const { URL } = require('url'); // Digunakan untuk parsing URL proxy
const app = express();
const PORT = 3000; // Port default server lokal. TIDAK PERLU DIUBAH.

// =========================================================================
// !!! PENTING: GANTI DENGAN DETAIL PROXY IP ANDA DI BAWAH INI !!!
// Format: 'http://[IP_PROXY]:[PORT_PROXY]' 
// Saat ini menggunakan IP dan port terakhir yang kita coba. Jika ini tidak berfungsi, 
// ganti ':80' menjadi ':8080', ':3128', atau port lain yang Anda yakini benar.
const YOUR_PROXY_ADDRESS = 'http://133.18.234.13:80'; // <-- GANTI DENGAN IP PROXY ASLI ANDA
// =========================================================================

// Fungsi untuk mengekstrak detail host, port, dan protocol dari URL proxy
function parseProxyAddress(proxyUrl) {
    let parts;
    try {
        // Coba parsing URL. Jika formatnya tidak lengkap, tambahkan protokol default.
        if (!proxyUrl.startsWith('http')) {
            proxyUrl = 'http://' + proxyUrl;
        }
        parts = new URL(proxyUrl);
    } catch (e) {
        console.error("Format alamat proxy tidak valid:", e);
        throw new Error("Alamat proxy harus dalam format yang benar, misalnya http://123.45.67.89:8080");
    }
    
    // Axios menggunakan properti 'auth' untuk autentikasi
    const auth = parts.username && parts.password ? {
        username: decodeURIComponent(parts.username),
        password: decodeURIComponent(parts.password)
    } : undefined;

    return {
        host: parts.hostname,
        port: parts.port ? parseInt(parts.port) : (parts.protocol === 'https:' ? 443 : 80),
        protocol: parts.protocol.replace(':', ''),
        auth: auth
    };
}

const proxyConfig = parseProxyAddress(YOUR_PROXY_ADDRESS);

// Endpoint untuk menangani permintaan proxy dari klien HTML
app.get('/api/proxy', async (req, res) => {
    // Ambil URL target dari parameter query '?url='
    const targetUrl = req.query.url; 

    if (!targetUrl) {
        return res.status(400).send('Parameter URL wajib disertakan.');
    }

    try {
        console.log(`Meminta konten dari: ${targetUrl} melalui proxy...`);
        
        // Lakukan permintaan dari server, MENGGUNAKAN PROXY ANDA
        const response = await axios({
            method: 'get',
            url: targetUrl,
            responseType: 'text', // Ambil sebagai teks
            // --- KONFIGURASI PROXY DI SISI SERVER ---
            proxy: {
                host: proxyConfig.host,
                port: proxyConfig.port,
                protocol: proxyConfig.protocol,
                auth: proxyConfig.auth // Menggunakan autentikasi jika ada
            },
            // --- END KONFIGURASI PROXY ---
            // Hindari pengalihan
            maxRedirects: 0 
        });

        // 1. Hapus Header Pemblokiran Iframe (Bypass X-Frame-Options)
        delete response.headers['x-frame-options'];
        delete response.headers['X-Frame-Options'];

        // 2. Hapus Header CSP yang mungkin memblokir iframe
        delete response.headers['content-security-policy'];
        delete response.headers['Content-Security-Policy'];

        // 3. Kirim kembali header dan konten yang sudah dimodifikasi
        for (const key in response.headers) {
            // Hindari pengkodean transfer yang dapat menyebabkan masalah pada klien
            if (key.toLowerCase() !== 'transfer-encoding' && key.toLowerCase() !== 'content-encoding') {
                res.setHeader(key, response.headers[key]);
            }
        }
        
        res.status(response.status).send(response.data);

    } catch (error) {
        const errorMessage = error.response ? 
            `Status HTTP: ${error.response.status}` : 
            `Koneksi gagal (Proxy atau Situs Target). Detail: ${error.message}`;

        console.error(`[ERROR PROXY] Gagal mem-proxy URL: ${targetUrl}. ${errorMessage}`);
        res.status(500).send(`Gagal memuat konten melalui server proxy. Mohon cek log server dan pastikan IP proxy Anda benar. Error: ${errorMessage}`);
    }
});

// Middleware untuk melayani file statis (seperti file HTML Anda)
// Ini memungkinkan Anda mengakses file HTML dengan http://localhost:3000/narrow_one_proxy_client.html
app.use(express.static(__dirname)); 

// Jalankan server
app.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`✅ Server proxy berjalan di: http://localhost:${PORT}`);
    console.log(`Akses halaman HTML Anda di: http://localhost:${PORT}/narrow_one_proxy_client.html`);
    console.log(`=======================================================`);
});
