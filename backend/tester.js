const axios = require('axios');

const API_BASE = 'http://localhost:5000/api';
axios.defaults.withCredentials = true;

const user = { email: "alpha@test.com", password: "Password123" };

async function testProtectedBalance() {
    console.log('--- Password-Protected Balance Test ---');
    try {
        // 1. Login
        console.log('1. Logging in...');
        const loginRes = await axios.post(`${API_BASE}/login`, user);
        const cookie = loginRes.headers['set-cookie'][0];

        // 2. Fetch Balance with WRONG password
        console.log('2. Attempting balance check with WRONG password...');
        try {
            await axios.post(`${API_BASE}/balance`, { password: "wrong_password" }, { headers: { Cookie: cookie } });
            console.log('FAILURE: Balance returned with wrong password!');
        } catch (err) {
            console.log('SUCCESS: Blocked with wrong password:', err.response.data.error);
        }

        // 3. Fetch Balance with CORRECT password
        console.log('3. Attempting balance check with CORRECT password...');
        const balRes = await axios.post(`${API_BASE}/balance`, { password: user.password }, { headers: { Cookie: cookie } });
        console.log('SUCCESS: Balance returned:', balRes.data.balance);

    } catch (err) {
        console.error('Test failed:', err.response ? err.response.data : err.message);
    }
}

testProtectedBalance();
