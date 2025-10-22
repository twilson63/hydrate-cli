#!/usr/bin/env node

const fetch = require('node-fetch');
const fs = require('fs');
const path = require('path');

async function checkSlotNonce(processId, nodeUrl = 'http://localhost:1984') {
  try {
    const [atSlot, latestData] = await Promise.all([
      fetch(`${nodeUrl}/${processId}~process@1.0/compute/at-slot`)
        .then(res => {
          if (!res.ok) throw new Error(`Failed to fetch at-slot: HTTP ${res.status}`);
          return res.text();
        })
        .then(text => parseInt(text)),
      
      fetch(`https://su-router.ao-testnet.xyz/${processId}/latest`)
        .then(res => {
          if (!res.ok) throw new Error(`Failed to fetch latest data: HTTP ${res.status}`);
          return res.json();
        })
    ]);

    const nonceTag = latestData?.message?.tags?.find(t => t.name === 'nonce');
    const nonce = nonceTag ? parseInt(nonceTag.value) : null;

    const result = {
      processId,
      atSlot,
      nonce,
      difference: nonce !== null ? nonce - atSlot : null,
      synced: nonce !== null ? atSlot >= nonce : false,
      timestamp: new Date().toISOString()
    };

    console.log(JSON.stringify(result, null, 2));
    return result;
  } catch (error) {
    console.error(`Error checking slot/nonce for ${processId}:`, error.message);
    return null;
  }
}

async function checkAllProcesses(nodeUrl = 'http://localhost:1984') {
  const checkpointsPath = path.join(__dirname, 'closest-checkpoints-oct9-noon.json');
  const checkpoints = JSON.parse(fs.readFileSync(checkpointsPath, 'utf8'));
  
  const processIds = Object.keys(checkpoints);
  const results = [];
  
  for (const processId of processIds) {
    const result = await checkSlotNonce(processId, nodeUrl);
    if (result) {
      results.push(result);
    }
  }
  
  return results;
}

const processId = process.argv[2];
const nodeUrl = process.argv[3];

if (!processId) {
  checkAllProcesses(nodeUrl);
} else {
  checkSlotNonce(processId, nodeUrl);
}
