import fetch from 'node-fetch';

async function checkSize() {
  try {
    const res = await fetch('https://deft-striker-409619-default-rtdb.asia-southeast1.firebasedatabase.app/connections.json?shallow=true');
    const data = await res.json();
    console.log("Connections keys:", data ? Object.keys(data).length : 0);
  } catch (e) {
    console.error(e);
  }
}
checkSize();
