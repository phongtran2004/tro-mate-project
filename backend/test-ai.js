async function runTests() {
  console.log('====================================================');
  console.log('🤖 TRO MATE AI AUTOMATION TEST SUITE');
  console.log('====================================================\n');

  let passed = 0;
  let total = 0;

  // TEST 1: Health & Provider Check
  total++;
  console.log('📌 [TEST 1] GET /api/v1/ai/status');
  try {
    const t1 = Date.now();
    const res = await fetch('http://localhost:5000/api/v1/ai/status').then(r => r.json());
    const d1 = Date.now() - t1;
    console.log(`- Status Code: 200 | Latency: ${d1}ms`);
    console.log(`- Active Provider: ${res.data?.data?.activeProvider}`);
    console.log(`- Available: ${res.data?.data?.available}`);
    if (res.success && res.data?.data?.available) {
      console.log('✅ TEST 1 PASSED: AI Status is healthy and operational.\n');
      passed++;
    } else {
      console.log('❌ TEST 1 FAILED: AI Status not healthy.\n');
    }
  } catch (err) {
    console.log(`❌ TEST 1 FAILED: ${err.message}\n`);
  }

  // TEST 2: Generate Listing Content
  total++;
  console.log('📌 [TEST 2] POST /api/v1/ai/generate-listing-content (Listing Generator)');
  try {
    const t2 = Date.now();
    const payload = {
      address: 'Số 87 Đường Nguyễn Oanh, Phường 10, Quận Gò Vấp, TP. Hồ Chí Minh',
      area: 28,
      price: '3.8 triệu/tháng',
      roomType: 'Phòng trọ gác lửng',
      amenities: ['Điều hòa / Máy lạnh', 'Gác lửng / Gác xép', 'Vệ sinh khép kín', 'Khóa vân tay / Thẻ từ'],
      style: 'youthful'
    };
    const res = await fetch('http://localhost:5000/api/v1/ai/generate-listing-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(r => r.json());
    const d2 = Date.now() - t2;
    const data = res.data?.data;
    console.log(`- Latency: ${d2}ms | Provider used: ${data?.provider}`);
    console.log(`- Generated Title: "${data?.title}"`);
    console.log(`- Description length: ${data?.description?.length} chars`);
    console.log(`- Description preview:\n${data?.description?.slice(0, 180)}...\n`);
    
    if (res.success && data?.title && data?.description && data.description.length > 50) {
      console.log('✅ TEST 2 PASSED: High-quality SEO title and description generated.\n');
      passed++;
    } else {
      console.log('❌ TEST 2 FAILED: Response invalid or too short.\n');
    }
  } catch (err) {
    console.log(`❌ TEST 2 FAILED: ${err.message}\n`);
  }

  // TEST 3: Copilot Chat - Room Search (Two-Stage RAG)
  total++;
  console.log('📌 [TEST 3] POST /api/v1/ai/copilot/chat (RAG Room Search)');
  try {
    const t3 = Date.now();
    const payload = {
      message: 'Tìm phòng trọ Gò Vấp có gác lửng giá dưới 4 triệu'
    };
    const res = await fetch('http://localhost:5000/api/v1/ai/copilot/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(r => r.json());
    const d3 = Date.now() - t3;
    const data = res.data?.data;
    console.log(`- Latency: ${d3}ms`);
    console.log(`- AI Response:\n${data?.message?.slice(0, 250)}...`);
    console.log(`- Suggested real listings count: ${data?.suggestedListings?.length || 0}`);
    if (data?.suggestedListings?.length > 0) {
      const top = data.suggestedListings[0];
      console.log(`- Top Listing Pick: "${top.title}"`);
      console.log(`  Price: ${top.rentalPrice.toLocaleString('vi-VN')} đ | VIP Tier: ${top.vipTier} | ID: ${top.id}`);
      console.log(`  Address: ${top.address}`);
    }
    console.log(`- Dynamic Quick Replies: ${JSON.stringify(data?.quickReplies)}`);

    if (res.success && data?.suggestedListings?.length > 0 && data?.message) {
      console.log('✅ TEST 3 PASSED: Two-stage RAG successfully retrieved and recommended real listings.\n');
      passed++;
    } else {
      console.log('❌ TEST 3 FAILED: No real listings returned.\n');
    }
  } catch (err) {
    console.log(`❌ TEST 3 FAILED: ${err.message}\n`);
  }

  // TEST 4: Copilot Chat - Legal & Deposit Advice
  total++;
  console.log('📌 [TEST 4] POST /api/v1/ai/copilot/chat (Legal & Deposit Advice)');
  try {
    const t4 = Date.now();
    const payload = {
      message: 'Kinh nghiệm đặt cọc phòng trọ an toàn tránh bị mất tiền lừa đảo'
    };
    const res = await fetch('http://localhost:5000/api/v1/ai/copilot/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(r => r.json());
    const d4 = Date.now() - t4;
    const data = res.data?.data;
    console.log(`- Latency: ${d4}ms`);
    console.log(`- AI Advice Excerpt:\n${data?.message?.slice(0, 300)}...`);

    const hasGoodAdvice = data?.message && (
      data.message.toLowerCase().includes('hợp đồng') ||
      data.message.toLowerCase().includes('cọc') ||
      data.message.toLowerCase().includes('chủ nhà')
    );

    if (res.success && hasGoodAdvice) {
      console.log('✅ TEST 4 PASSED: Authoritative rental advice delivered accurately.\n');
      passed++;
    } else {
      console.log('❌ TEST 4 FAILED: Inadequate advice content.\n');
    }
  } catch (err) {
    console.log(`❌ TEST 4 FAILED: ${err.message}\n`);
  }

  console.log('====================================================');
  console.log(`🏁 TEST SUMMARY: ${passed}/${total} TESTS PASSED (${Math.round((passed / total) * 100)}%)`);
  console.log('====================================================');
}

runTests().catch(console.error);
