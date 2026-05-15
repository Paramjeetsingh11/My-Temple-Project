const axios = require('axios');

const API_URL = 'http://localhost:5000/api';

async function testPhase5a() {
  try {
    console.log('--- STARTING PHASE 5A: ENTERPRISE AARTI SYSTEM TEST ---');

    // 1. Authenticate Users
    console.log('\n[1] Authenticating users...');
    const opLogin = await axios.post(`${API_URL}/auth/login`, { email: 'operator@example.com', password: 'operator123', isAdmin: true });
    const opToken = opLogin.data.token;
    const opHeaders = { Authorization: `Bearer ${opToken}` };

    const trLogin = await axios.post(`${API_URL}/auth/login`, { email: 'trustee@example.com', password: 'trustee123', isAdmin: true });
    const trToken = trLogin.data.token;
    const trHeaders = { Authorization: `Bearer ${trToken}` };

    const adminLogin = await axios.post(`${API_URL}/auth/login`, { email: 'admin@example.com', password: 'admin123', isAdmin: true });
    const adminToken = adminLogin.data.token;
    const adminHeaders = { Authorization: `Bearer ${adminToken}` };
    console.log('✔ All roles authenticated');

    // [New] Ensure Assignments
    console.log('\n[1.1] Ensuring temple assignments...');
    const trUserRes = await axios.get(`${API_URL}/users`, { headers: adminHeaders });
    const trUser = trUserRes.data.data.find(u => u.email === 'trustee@example.com');
    const opUser = trUserRes.data.data.find(u => u.email === 'operator@example.com');
    
    // Assign Trustee
    await axios.post(`${API_URL}/assignments`, {
      temple_id: 1,
      user_id: trUser.id,
      assigned_role: 'trustee'
    }, { headers: adminHeaders }).catch(() => {}); // Ignore if already assigned
    
    // Assign Operator
    await axios.post(`${API_URL}/assignments`, {
      temple_id: 1,
      user_id: opUser.id,
      assigned_role: 'operator'
    }, { headers: adminHeaders }).catch(() => {});
    
    console.log('✔ Assignments verified');

    // 2. Super Admin Direct Add
    console.log('\n[2] Testing Super Admin Direct Add...');
    const adminAddRes = await axios.post(`${API_URL}/aarti`, {
      temple_id: 1,
      aarti_name: 'Admin Live Aarti',
      start_time: '05:00:00',
      end_time: '05:30:00',
      description: 'Added directly by Super Admin'
    }, { headers: adminHeaders });
    const aartiId1 = adminAddRes.data.data;
    console.log(`✔ Aarti #${aartiId1} created directly by Admin`);

    // 3. Trustee Direct Add (Assigned Temple)
    console.log('\n[3] Testing Trustee Direct Add (Assigned Temple)...');
    // Ensure trustee is assigned to temple 1 (Kedarnath)
    const trAddRes = await axios.post(`${API_URL}/aarti`, {
      temple_id: 1,
      aarti_name: 'Trustee Live Aarti',
      start_time: '06:00:00',
      end_time: '06:30:00',
      description: 'Added directly by Trustee'
    }, { headers: trHeaders });
    const aartiId2 = trAddRes.data.data;
    console.log(`✔ Aarti #${aartiId2} created directly by Trustee`);

    // 4. Operator Workflow Request (Add)
    console.log('\n[4] Testing Operator Workflow Request (AARTI_ADD)...');
    const opAddRes = await axios.post(`${API_URL}/aarti`, {
      temple_id: 1,
      aarti_name: 'Operator Workflow Aarti',
      start_time: '07:00:00',
      end_time: '07:30:00',
      description: 'Requested by Operator'
    }, { headers: opHeaders });
    const requestId = opAddRes.data.data;
    console.log(`✔ Aarti ADD Request #${requestId} submitted`);

    // 5. Workflow Execution: Trustee Verify -> Admin Approve -> Publish
    console.log('\n[5] Executing Workflow for AARTI_ADD...');
    await axios.put(`${API_URL}/workflow/trustee-approve/${requestId}`, { remarks: 'Trustee Verified' }, { headers: trHeaders });
    await axios.put(`${API_URL}/workflow/admin-approve/${requestId}`, { remarks: 'Admin Approved' }, { headers: adminHeaders });
    await axios.put(`${API_URL}/workflow/publish/${requestId}`, {}, { headers: adminHeaders });
    console.log('✔ Workflow completed and published');

    // 6. Verify Live Data Sync
    console.log('\n[6] Verifying Live Data Sync...');
    const liveRes = await axios.get(`${API_URL}/aarti/temple/1`);
    const workflowAarti = liveRes.data.data.find(a => a.aarti_name === 'Operator Workflow Aarti');
    let aartiId3;
    
    if (workflowAarti) {
      console.log('✔ Operator requested aarti is now LIVE');
      aartiId3 = workflowAarti.id;
      
      // 7. Operator Workflow Request (Edit)
      console.log('\n[7] Testing Operator Workflow Request (AARTI_EDIT)...');
      const opEditRes = await axios.put(`${API_URL}/aarti/${aartiId3}`, {
        aarti_name: 'Operator Workflow Aarti (Updated)',
        start_time: '07:15:00',
        end_time: '07:45:00'
      }, { headers: opHeaders });
      const editRequestId = opEditRes.data.data;
      console.log(`✔ Aarti EDIT Request #${editRequestId} submitted`);

      // Complete Edit Workflow
      await axios.put(`${API_URL}/workflow/trustee-approve/${editRequestId}`, { remarks: 'OK' }, { headers: trHeaders });
      await axios.put(`${API_URL}/workflow/admin-approve/${editRequestId}`, { remarks: 'OK' }, { headers: adminHeaders });
      await axios.put(`${API_URL}/workflow/publish/${editRequestId}`, {}, { headers: adminHeaders });
      
      const liveRes2 = await axios.get(`${API_URL}/aarti/temple/1`);
      const updatedAarti = liveRes2.data.data.find(a => a.id === aartiId3);
      if (updatedAarti.aarti_name === 'Operator Workflow Aarti (Updated)') {
        console.log('✔ Operator edit successfully applied to LIVE data');
      } else {
        throw new Error('Edit failed to sync');
      }

      // 8. Operator Workflow Request (Delete)
      console.log('\n[8] Testing Operator Workflow Request (AARTI_DELETE)...');
      const opDelRes = await axios.delete(`${API_URL}/aarti/${aartiId3}`, { headers: opHeaders });
      const delRequestId = opDelRes.data.data;
      console.log(`✔ Aarti DELETE Request #${delRequestId} submitted`);

      // Complete Delete Workflow
      await axios.put(`${API_URL}/workflow/trustee-approve/${delRequestId}`, { remarks: 'OK' }, { headers: trHeaders });
      await axios.put(`${API_URL}/workflow/admin-approve/${delRequestId}`, { remarks: 'OK' }, { headers: adminHeaders });
      await axios.put(`${API_URL}/workflow/publish/${delRequestId}`, {}, { headers: adminHeaders });
      
      const liveRes3 = await axios.get(`${API_URL}/aarti/temple/1`);
      const deletedAarti = liveRes3.data.data.find(a => a.id === aartiId3);
      if (!deletedAarti) {
        console.log('✔ Operator deletion successfully reflected in LIVE data (Soft Deleted)');
      } else {
        throw new Error('Deletion failed to reflect');
      }
    } else {
      throw new Error('Workflow aarti not found in live data');
    }

    // 9. Soft Delete Verification
    console.log('\n[9] Verifying Soft Delete Integrity...');
    // We need to use the actual ID of the deleted aarti
    const adminCheckRes = await axios.get(`${API_URL}/aarti/${aartiId3}`, { headers: adminHeaders });
    if (adminCheckRes.data.data.is_deleted) {
      console.log('✔ Record still exists in DB but marked as is_deleted=TRUE');
    } else {
      throw new Error(`Record ${aartiId3} should be marked as deleted (is_deleted: ${adminCheckRes.data.data.is_deleted})`);
    }

    console.log('\n--- ALL PHASE 5A ENTERPRISE TESTS PASSED ---');
  } catch (error) {
    console.error('\n✖ TEST SUITE CRASHED');
    if (error.response) {
      console.error('Response Error:', error.response.data);
    } else {
      console.error('Error Message:', error.message);
    }
    process.exit(1);
  }
}

testPhase5a();
