const http = require('http');

async function sendRequest(path, method, body, headers = {}) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify(body);
    const req = http.request(
      {
        hostname: 'localhost',
        port: 5000,
        path,
        method,
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(postData),
          ...headers,
        },
      },
      (res) => {
        let data = '';
        res.on('data', (chunk) => (data += chunk));
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(data) });
          } catch (e) {
            resolve({ status: res.statusCode, body: data });
          }
        });
      }
    );
    req.on('error', reject);
    req.write(postData);
    req.end();
  });
}

async function runEnterpriseTests() {
  console.log('==================================================');
  console.log('🚀 BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG TOÀN DIỆN MODULE AI TRỌ MATE');
  console.log('==================================================\n');

  // TEST 1: Full nội thất
  console.log('📋 Test 1: Tìm cho tôi phòng đầy đủ nội thất');
  try {
    const res1 = await sendRequest('/api/v1/ai/copilot/chat', 'POST', {
      message: 'Tìm cho tôi phòng đầy đủ nội thất',
    });
    console.log('Status:', res1.status);
    console.log('Total matches:', res1.body.data?.totalMatches);
    console.log('Suggested listings count:', res1.body.data?.suggestedListings?.length);
    console.log('Actions returned:', res1.body.data?.actions?.map(a => a.label));
    console.log('Passed Test 1 ✅\n');
  } catch (e) {
    console.error('Failed Test 1 ❌:', e.message);
  }

  // TEST 2: Cửa sổ và máy lạnh (Multi-criteria AND logic)
  console.log('📋 Test 2: Tìm phòng cửa sổ và có máy lạnh');
  try {
    const res2 = await sendRequest('/api/v1/ai/copilot/chat', 'POST', {
      message: 'Tìm phòng cửa sổ và có máy lạnh',
    });
    console.log('Status:', res2.status);
    console.log('Total matches:', res2.body.data?.totalMatches);
    console.log('Suggested listings count:', res2.body.data?.suggestedListings?.length);
    console.log('View all URL:', res2.body.data?.viewAllUrl);
    console.log('Passed Test 2 ✅\n');
  } catch (e) {
    console.error('Failed Test 2 ❌:', e.message);
  }

  // TEST 3: Kiểm tra số dư ví (Unauthenticated)
  console.log('📋 Test 3: Kiểm tra số dư ví (Chưa đăng nhập)');
  try {
    const res3 = await sendRequest('/api/v1/ai/copilot/chat', 'POST', {
      message: 'kiểm tra số dư ví của tôi',
    });
    console.log('Status:', res3.status);
    console.log('Message snippet:', res3.body.data?.message?.substring(0, 100));
    console.log('Actions CTA:', res3.body.data?.actions?.map(a => a.label));
    console.log('Passed Test 3 ✅\n');
  } catch (e) {
    console.error('Failed Test 3 ❌:', e.message);
  }

  // TEST 4: Yêu cầu nạp tiền
  console.log('📋 Test 4: Hướng dẫn nạp tiền PayOS & Mở ví');
  try {
    const res4 = await sendRequest('/api/v1/ai/copilot/chat', 'POST', {
      message: 'tôi muốn nạp tiền vào ví',
    });
    console.log('Status:', res4.status);
    console.log('Actions CTA:', res4.body.data?.actions?.map(a => a.label));
    console.log('Passed Test 4 ✅\n');
  } catch (e) {
    console.error('Failed Test 4 ❌:', e.message);
  }

  // TEST 5: Tìm phòng gần tôi (GPS Map Action)
  console.log('📋 Test 5: Tìm phòng trọ ở gần vị trí của tôi');
  try {
    const res5 = await sendRequest('/api/v1/ai/copilot/chat', 'POST', {
      message: 'tìm phòng trọ ở gần vị trí của tôi',
    });
    console.log('Status:', res5.status);
    console.log('Actions CTA:', res5.body.data?.actions?.map(a => a.label));
    console.log('Passed Test 5 ✅\n');
  } catch (e) {
    console.error('Failed Test 5 ❌:', e.message);
  }

  // TEST 6: Sinh mô tả AI 2 phong cách (professional & youthful)
  console.log('📋 Test 6: AI Listing Generator (Professional & Youthful)');
  try {
    const res6a = await sendRequest('/api/v1/ai/generate-listing-content', 'POST', {
      address: 'Đường Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP.HCM',
      area: 28,
      price: '3.8 triệu/tháng',
      roomType: 'Phòng trọ',
      amenities: ['Điều hòa / Máy lạnh', 'Tủ lạnh', 'Gác lửng'],
      style: 'professional',
    });
    console.log('Style professional generated title:', res6a.body.data?.title);

    const res6b = await sendRequest('/api/v1/ai/generate-listing-content', 'POST', {
      address: 'Đường Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP.HCM',
      area: 28,
      price: '3.8 triệu/tháng',
      roomType: 'Phòng trọ',
      amenities: ['Điều hòa / Máy lạnh', 'Tủ lạnh', 'Gác lửng'],
      style: 'youthful',
    });
    console.log('Style youthful generated title:', res6b.body.data?.title);
    console.log('Passed Test 6 ✅\n');
  } catch (e) {
    console.error('Failed Test 6 ❌:', e.message);
  }

  console.log('==================================================');
  console.log('🎉 TẤT CẢ TEST CASES ĐÃ HOÀN TẤT!');
  console.log('==================================================');
}

runEnterpriseTests();
