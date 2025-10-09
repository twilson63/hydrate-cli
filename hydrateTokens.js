const tokens = {
  // push-5
  //"O2mmX6O7ZNUnRfE8pYtzTT2uH55dXrvIR8YeaOEsp9I": { name: "Send"}
  // "qhMOXu9ANdOmOE38fHC3PnJuRsAQ6JzGFNq09oBSmpM": { name: "kredit"}
  //"wTTkZPnORwkt8PMV7CpJ4KVHUV3cY8pWKJgHkUEGM4g": { name: "stargrid main" }
  // "zcc1dz6iNzmvi5ggTwHeh-wylShevKvdAJGLQId3TOs": { name: "AITRUMP:wAR:30"}
  //"xRt-J-awbZqQ7IgzrM5yxRCS9ub0oxnyjyfmRuVU_hg": { name: "Agent:wAR:30"}
  // "zdEJQ8FLgwzzOXfZqO27A3Evf0gARZzcdtRrPk2z5RE": { name: "Botega LP DUM/LLAMA" }
  // "xKlff1AfzlpfQUJTnXe8fwFNwpwPfi4kelcp1jdhFQ8": { name: "OPERATOR"}
  //"y9NnhY2RtCz0JP7LMJM8lIG2yGpZDAg0FUMYwDK_0Pg": { name: "eth4evertoken" }
  //"_HbnZH5blAZH0CNT1k_dpRrGXWCzBg34hjMUkoDrXr0": { name: "bp_token" }
  //"rKpOUxssKxgfXQOpaCq22npHno6oRw66L3kZeoo_Ndk": { name: "settle"}
  // "qdQpUbmIlaZnODphdxPTCKgd6QzC-CT46H92JXZAdcg" : {name: "ffpscan"}
  // "ZPtXysH_xT7NZAdcifpvNg7cbcPnnFXBFhNQRO2jLVU": { name: "ALONEonCHAIN"}
  //"joQ5ZE3fqOWDQJACQtZwE7EhCeqv8SF9UihBTkayQhA": { name: "_aro" }
  //"WuAkqYvunUtsD8uvpsK9XtR7_5-fbnH3ATD4DJrl-Ac": { name: "Botega LP DUMDUM/aAR" }
  // "JkN_xrwtnNAaz3bk3XHVG2Dws5tXXT2cIZ49X0lRi1c": { name: "Botega LP NAB/DUMDUM" }
  //"qkxDKhmu6-fnYfHrBU2nlYvDDZricQoEyyTmS5rKaWM": { name: "qAR:DUMDUM:100" }
  // "ts1g66Vq9fgmrswDR56zM0zlRYfblnMxyRgg90Z1Iq0": { name: "DUMDUM:wAR:5" }
  //"HchP3S4-XCrDm5twzUP0pKYdcAP2JiJtpn7Y4kD0oY4": { name: "dumdum_ar_30" }
  // localhost
  //"ZTTO02BL2P-lseTLUgiIPD9d0CF1sc4LbMA2AQ7e9jo": { name: "vouch" }
  // "NTE-RcHEeO15MYMUbXwWytRxn_IUJmXPKPOFVc5qZcg": { name: "_mint_" }
  "joQ5ZE3fqOWDQJACQtZwE7EhCeqv8SF9UihBTkayQhA": { name: "_aro" }

}

const HB_URL = 'http://localhost:8734'
// const HB_URL = 'https://push-5.forward.computer'
const hydrateToken = async (token, slotThreshold = 300000) => {
  const name = tokens[token].name
  const suRes = await fetch(`https://su-router.ao-testnet.xyz/${token}/latest`, {
    signal: AbortSignal.timeout(20000)
  }).then(res => res.json())
  const nonce = suRes?.assignment?.tags?.find(t => t.name === 'Nonce')?.value || 0
  const target = parseInt(nonce)
  console.log({ token, target })
  if (parseInt(nonce) > slotThreshold) {
    console.log(`Importing process ${token} (${name}), target: ${nonce}`)
    await fetch(`${HB_URL}/~genesis-wasm@1.0/import&process-id=${token}`)
      .catch(err => {
        console.error(err)
      })
  }
  const cronPath = `${token}~process@1.0/now`
  await fetch(`${HB_URL}/~cron@1.0/once?cron-path=${cronPath}`)
    .catch(err => {
      console.error(err)
    })

  let atSlot = 0
  while (atSlot < target) {
    const atSlotResponse = await fetch(`${HB_URL}/${token}~process@1.0/compute/at-slot`)
      .then(res => res.text())
    atSlot = parseInt(atSlotResponse)
    console.log(`${token} (${name}) | ${atSlot} / ${target} | ${target - atSlot} remaining`)
    await new Promise(resolve => setTimeout(resolve, 2000))
  }
      
  console.log(`Reached target for process ${token} (${name}), waiting 10 seconds and kicking off cron`)
  await new Promise(resolve => setTimeout(resolve, 10000))
  await fetch(`${HB_URL}/~cron@1.0/every?interval=5-minutes&cron-path=${cronPath}`)
  console.log(`Cron kicked off for process ${token} (${name})`)
}

const main = async (slotThreshold = 300000) => {
  const promises = []
  for (const token of Object.keys(tokens)) {
    promises.push(hydrateToken(token, slotThreshold))
  }
  await Promise.all(promises)
}

// Allow slot threshold to be configured via command line argument or environment variable
const slotThreshold = process.argv[2] ? parseInt(process.argv[2]) : 
                     process.env.SLOT_THRESHOLD ? parseInt(process.env.SLOT_THRESHOLD) : 
                     300000;

main(slotThreshold)
