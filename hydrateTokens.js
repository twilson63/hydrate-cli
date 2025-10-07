const tokens = {
}

const HB_URL = 'http://localhost:8734'
const hydrateToken = async (token) => {
  const name = tokens[token].name
  const suRes = await fetch(`https://su-router.ao-testnet.xyz/${token}/latest`, {
    signal: AbortSignal.timeout(20000)
  }).then(res => res.json())
  const nonce = suRes?.assignment?.tags?.find(t => t.name === 'Nonce')?.value || 0
  const target = parseInt(nonce)
  console.log({ token, target })
  if (parseInt(nonce) > 300000) {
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

const main = async () => {
  const promises = []
  for (const token of Object.keys(tokens)) {
    promises.push(hydrateToken(token))
  }
  await Promise.all(promises)
}

main()
