const axios = require('axios').default;
const cheerio = require('cheerio');
const { wrapper } = require('axios-cookiejar-support');
const { CookieJar } = require('tough-cookie');
const qs = require('qs'); // Thư viện để format data dạng form-urlencoded

// --- THÔNG TIN INPUT CỦA BẠN ---
const INFO = {
    orderNumber: '233814445',
    email: 'Padillaedgar760@gmail.com',
    zipCode: '98499'
};

const START_URL = 'https://www.columbia.com/on/demandware.store/Sites-Columbia_US-Site/en_US/Login-Show?source=Order-Status&r=1';
const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

// Setup Cookie Jar
const jar = new CookieJar();
const client = wrapper(axios.create({
    jar,
    withCredentials: true,
    headers: {
        'User-Agent': USER_AGENT,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
    }
}));

async function main() {
    try {
        console.log('⏳ Đang truy cập trang Order Status...');
        
        // BƯỚC 1: GET REQUEST
        const res = await client.get(START_URL);
        const $ = cheerio.load(res.data);

        // BƯỚC 2: TRÍCH XUẤT DỮ LIỆU ĐỘNG (Quan trọng!)
        // Columbia dùng Demandware, nên ta phải tìm form dựa trên đặc điểm của nó
        // Thường form check order sẽ có class hoặc id liên quan đến "track" hoặc "order"
        
        // Tìm thẻ form chứa input Order Number
        const form = $('input[name*="csrf_token"]').closest('form');
        
        if (!form.length) {
            throw new Error('Không tìm thấy form Check Order. Có thể cấu trúc web đã đổi hoặc bị chặn.');
        }

        // Lấy CSRF token từ form
        const csrfToken = $('input[name="csrf_token"]').val();
        
        if (!csrfToken) {
            throw new Error('Không tìm thấy CSRF token trong form.');
        }

        console.log(`   - CSRF Token: ${csrfToken}`);

        // BƯỚC 3: CHUẨN BỊ QUERY PARAMETERS
        // Sử dụng tên field cố định như trong URL mẫu
        const queryParams = {
            'trackOrderNumber': INFO.orderNumber,
            'trackOrderEmail': INFO.email,
            'trackOrderPostal': INFO.zipCode,
            'csrf_token': csrfToken,
            'submit': 'submit'
        };

        // Xây dựng URL với query parameters
        const baseUrl = 'https://www.columbia.com/on/demandware.store/Sites-Columbia_US-Site/en_US/Order-Track';
        const fullUrl = `${baseUrl}?${qs.stringify(queryParams)}`;
        
        console.log(`🎯 URL đầy đủ: ${fullUrl}`);
        console.log('🚀 Đang gửi GET request...');

        // BƯỚC 4: GỬI GET REQUEST
        const postRes = await client.get(fullUrl, {
            headers: {
                'Referer': START_URL,
                'Origin': 'https://www.columbia.com'
            }
        });

        console.log('✅ Request hoàn tất! Status:', postRes.status);
        
        // BƯỚC 5: PHÂN TÍCH KẾT QUẢ
        // Thường nếu thành công, server sẽ redirect hoặc trả về HTML chi tiết đơn hàng
        const $result = cheerio.load(postRes.data);
        
        // In ra tiêu đề trang hoặc tìm thông tin đơn hàng để kiểm tra
        const pageTitle = $result('title').text().trim();
        console.log('📄 Page Title nhận được:', pageTitle);

        // Check nhanh xem có lỗi hiển thị không
        const errorMsg = $result('.error-form').text().trim() || $result('.invalid-feedback').text().trim();
        if (errorMsg) {
            console.log('⚠️ Server trả về lỗi trên giao diện:', errorMsg);
        } else {
            console.log('🎉 Có vẻ thành công! Hãy kiểm tra HTML output.');
            // fs.writeFileSync('result.html', postRes.data); // Bạn có thể lưu file để xem
        }

    } catch (error) {
        console.error('❌ Lỗi:', error.message);
        if (error.response) {
            console.error('Status Code:', error.response.status);
        }
    }
}

main();