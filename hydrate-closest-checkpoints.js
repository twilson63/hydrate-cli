const fs = require('fs');

const HB_URL = 'http://localhost:8734';
// const HB_URL = 'https://push-5.forward.computer';

const hydrateClosestCheckpoints = async () => {
  try {
    // Read the closest checkpoints JSON file
    const checkpointsData = JSON.parse(fs.readFileSync('closest-checkpoints-oct9-noon.json', 'utf8'));
    
    // Filter out entries that weren't found
    const validEntries = Object.entries(checkpointsData).filter(([key, value]) => value.found === true);
    
    console.log(`Found ${validEntries.length} valid checkpoint entries to hydrate`);
    
    // Process each valid entry
    for (const [processKey, checkpointData] of validEntries) {
      const checkpoint = checkpointData.transactionId;
      
      console.log(`\nProcessing process: ${processKey}`);
      console.log(`Checkpoint: ${checkpoint}`);
      
      try {
        // Call 1: Import genesis wasm with checkpoint (only if we have a valid checkpoint)
        if (checkpoint && checkpoint !== 'undefined' && checkpoint !== 'null') {
          const importUrl = `${HB_URL}/~genesis-wasm@1.0/import=${checkpoint}?process-id=${processKey}`;
          console.log(`Calling: ${importUrl}`);
          
          const importResponse = await fetch(importUrl, {
            signal: AbortSignal.timeout(30000)
          });
          
          if (!importResponse.ok) {
            console.error(`Import failed for ${processKey}: ${importResponse.status} ${importResponse.statusText}`);
          } else {
            console.log(`Import successful for ${processKey}`);
          }
          
          // Small delay between calls
          await new Promise(resolve => setTimeout(resolve, 1000));
        } else {
          console.log(`No valid checkpoint for ${processKey}, skipping genesis-wasm import`);
        }
        
        // Call 2: Trigger cron once
        const cronUrl = `${HB_URL}/~cron@1.0/once?cron-path=${processKey}/now`;
        console.log(`Calling: ${cronUrl}`);
        
        const cronResponse = await fetch(cronUrl, {
          signal: AbortSignal.timeout(30000)
        });
        
        if (!cronResponse.ok) {
          console.error(`Cron trigger failed for ${processKey}: ${cronResponse.status} ${cronResponse.statusText}`);
        } else {
          console.log(`Cron trigger successful for ${processKey}`);
        }
        
        // Delay before processing next entry
        await new Promise(resolve => setTimeout(resolve, 2000));
        
      } catch (error) {
        console.error(`Error processing ${processKey}:`, error.message);
      }
    }
    
    console.log('\nHydration of closest checkpoints completed!');
    
  } catch (error) {
    console.error('Error reading or processing checkpoints file:', error.message);
    process.exit(1);
  }
};

// Run the hydration script
hydrateClosestCheckpoints();