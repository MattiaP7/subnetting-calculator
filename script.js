class IPv4 {
  constructor(addr) {
    this.address = addr >>> 0;
  }

  static fromString(ipStr) {
    const parts = ipStr.split(".");
    if (parts.length !== 4) throw new Error("Formato IP non valido");
    let addr = 0;
    for (let i = 0; i < 4; i++) {
      const part = parseInt(parts[i]);
      if (isNaN(part) || part < 0 || part > 255)
        throw new Error(`Ottetto ${i + 1} errato`);
      addr = (addr << 8) | part;
    }
    return new IPv4(addr);
  }

  toString() {
    return [
      (this.address >>> 24) & 0xff,
      (this.address >>> 16) & 0xff,
      (this.address >>> 8) & 0xff,
      this.address & 0xff,
    ].join(".");
  }
}

let lastResults = [];

function toggleMode(mode) {
  document
    .getElementById("vlsmInputSection")
    .classList.toggle("d-none", mode !== "VLSM");
  document
    .getElementById("flsmInputSection")
    .classList.toggle("d-none", mode !== "FLSM");
}

function addSubnetRow(value = "") {
  const container = document.getElementById("subnetsContainer");
  const div = document.createElement("div");
  div.className = "col-md-3 mb-2";
  div.innerHTML = `
        <div class="input-group input-group-sm">
            <span class="input-group-text">H</span>
            <input type="number" class="form-control host-input" placeholder="Host" value="${value}">
            <button class="btn btn-outline-danger" onclick="this.parentElement.parentElement.remove()">×</button>
        </div>
    `;
  container.appendChild(div);
}

function calculateHostBits(hosts) {
  let bits = 0;
  while (Math.pow(2, bits) - 2 < hosts) bits++;
  return bits;
}

function calculate() {
  try {
    const baseIP = IPv4.fromString(document.getElementById("baseIP").value);
    const startCIDR = parseInt(document.getElementById("baseMask").value);

    if (isNaN(startCIDR) || startCIDR < 1 || startCIDR > 32) {
      throw new Error("Maschera di partenza non valida (1-32)");
    }

    // Calcolo limite massimo indirizzi consentiti dalla maschera base
    const availableAddresses = Math.pow(2, 32 - startCIDR);
    const maxAddress = baseIP.address + availableAddresses;

    const isVLSM = document.getElementById("modeVLSM").checked;
    let hostsPerSubnet = [];

    if (isVLSM) {
      hostsPerSubnet = Array.from(document.querySelectorAll(".host-input"))
        .map((i) => parseInt(i.value))
        .filter((v) => !isNaN(v) && v > 0)
        .sort((a, b) => b - a);
    } else {
      const n = parseInt(document.getElementById("numSubnetsFixed").value);
      const h = parseInt(document.getElementById("hostsFixed").value);
      if (isNaN(n) || isNaN(h)) throw new Error("Valori FLSM mancanti");
      hostsPerSubnet = Array(n).fill(h);
    }

    if (hostsPerSubnet.length === 0)
      throw new Error("Aggiungi almeno una sottorete");

    let currentIP = baseIP.address;
    const results = [];

    for (let requested of hostsPerSubnet) {
      const bits = calculateHostBits(requested);
      const size = Math.pow(2, bits);
      const prefix = 32 - bits;

      if (currentIP + size > maxAddress) {
        throw new Error(
          `Spazio esaurito per la maschera /${startCIDR}! Mancano indirizzi per soddisfare ${requested} host.`,
        );
      }

      results.push({
        network: new IPv4(currentIP).toString(),
        range: `${new IPv4(currentIP + 1).toString()} - ${new IPv4(currentIP + size - 2).toString()}`,
        gateway: new IPv4(currentIP + size - 2).toString(),
        broadcast: new IPv4(currentIP + size - 1).toString(),
        cidr: prefix,
        requested: requested,
        wasted: size - requested - 2,
      });

      currentIP += size;
    }

    renderTable(results);
    lastResults = results;
    document.getElementById("resultsArea").classList.remove("d-none");
  } catch (e) {
    alert(e.message);
  }
}

function renderTable(data) {
  const tbody = document.getElementById("resultsBody");
  tbody.innerHTML = data
    .map(
      (s, i) =>
        `
        <tr>
            <td>${i + 1}</td>
            <td class="fw-bold">${s.network}</td>
            <td class="text-muted">${s.range}</td>
            <td>${s.gateway}</td>
            <td>${s.broadcast}</td>
            <td><span class="badge bg-primary">/${s.cidr}</span></td>
            <td>${s.requested}</td>
            <td class="text-danger">${s.wasted}</td>
        </tr>
    `,
    )
    .join("");
}

function exportCSV() {
  let csv =
    "ID,Network,FirstHost,LastHost,Gateway,Broadcast,Prefix,Requested,Wasted\n";
  lastResults.forEach((s, i) => {
    const [first, last] = s.range.split(" - ");
    csv += `${i + 1},${s.network},${first},${last},${s.gateway},${s.broadcast},${s.cidr},${s.requested},${s.wasted}\n`;
  });
  const blob = new Blob([csv], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "piano_indirizzamento.csv";
  a.click();
}

window.onload = () => [100, 50, 20].forEach((v) => addSubnetRow(v));
