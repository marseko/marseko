const $ = (id) => document.getElementById(id);

const inputs = [
  "floorHeight", "stepCount", "stairWidth", "treadDepth",
  "railHeightType", "balusterSpacing", "balusterWidth", "railWeight"
];

const number = (value) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
};

const cm = (value) => `${value.toFixed(1)} cm`;
const formatKg = (value) => `${value.toFixed(2)} kg`;

function createSegment(values = {}) {
  const row = document.createElement("div");
  row.className = "segment";
  row.innerHTML = `
    <label>Ad / Tip
      <input class="segmentName" type="text" value="${values.name || "Ara dinlenme"}" />
    </label>
    <label>Ek uzunluk (cm)
      <input class="segmentLength" type="number" min="0" step="0.1" value="${values.length ?? 100}" />
    </label>
    <label>Ek yükseklik (cm)
      <input class="segmentRise" type="number" min="0" step="0.1" value="${values.rise ?? 0}" />
    </label>
    <button class="remove-button" type="button" title="Segmenti kaldır">×</button>
  `;
  row.querySelector(".remove-button").addEventListener("click", () => {
    row.remove();
    calculate();
  });
  row.querySelectorAll("input").forEach((input) => input.addEventListener("input", calculate));
  $("segmentList").appendChild(row);
}

function segmentValues() {
  return [...document.querySelectorAll(".segment")].map((row) => ({
    name: row.querySelector(".segmentName").value.trim() || "Ek segment",
    length: number(row.querySelector(".segmentLength").value),
    rise: number(row.querySelector(".segmentRise").value)
  }));
}

function calculate() {
  const floorHeight = number($("floorHeight").value);
  const stepCount = Math.max(1, Math.round(number($("stepCount").value)));
  const stairWidth = number($("stairWidth").value);
  const treadDepth = number($("treadDepth").value);
  const railHeight = number($("railHeightType").value);
  const maxSpacing = number($("balusterSpacing").value);
  const balusterWidth = number($("balusterWidth").value);
  const railWeight = number($("railWeight").value);

  if (!floorHeight || !stairWidth || !treadDepth || !maxSpacing) {
    setStatus("Gerekli ölçüler sıfır veya boş olamaz.", "error");
    return;
  }

  const segments = segmentValues();
  const segmentLength = segments.reduce((sum, item) => sum + item.length, 0);
  const segmentRise = segments.reduce((sum, item) => sum + item.rise, 0);
  const rise = floorHeight / stepCount;
  const baseRun = treadDepth * stepCount;
  const totalRun = baseRun + segmentLength;
  const angle = Math.atan((floorHeight + segmentRise) / totalRun) * 180 / Math.PI;
  const ergonomics = 2 * rise + treadDepth;
  const stairRailLength = Math.sqrt(baseRun ** 2 + floorHeight ** 2);
  const segmentRailLength = segments.reduce(
    (sum, item) => sum + Math.sqrt(item.length ** 2 + item.rise ** 2),
    0
  );
  const railLength = stairRailLength + segmentRailLength;

  const balusterAvailableWidth = Math.max(0, stairWidth - balusterWidth);
  const regularBalusters = balusterAvailableWidth > 0
    ? Math.ceil(balusterAvailableWidth / (maxSpacing + balusterWidth))
    : 0;
  const postCount = regularBalusters + 2;
  const balusterLengthEstimate = postCount * railHeight;
  const profileWeight = railWeight * ((railLength + balusterLengthEstimate) / 100);

  $("rise").textContent = cm(rise);
  $("totalRise").textContent = cm(floorHeight + segmentRise);
  $("run").textContent = cm(totalRun);
  $("angle").textContent = `${angle.toFixed(1)}°`;
  $("ergonomics").textContent = `${ergonomics.toFixed(1)} cm`;
  $("railLength").textContent = cm(railLength);
  $("postCount").textContent = `${postCount} adet`;
  $("profileWeight").textContent = formatKg(profileWeight);

  let statusText = "Ölçüler hesaplandı.";
  let statusClass = "";
  if (rise < 16 || rise > 18) {
    statusText = "Basamak yüksekliği önerilen 16–18 cm aralığı dışında.";
    statusClass = "warning";
  } else if (ergonomics < 63 || ergonomics > 65) {
    statusText = "Ergonomi 63–65 cm aralığından farklı; derinlik veya basamak yüksekliği kontrol edilmeli.";
    statusClass = "warning";
  } else {
    statusText = "Basamak yüksekliği ve adım ergonomisi uygun aralıkta.";
  }
  setStatus(statusText, statusClass);

  drawDiagram(floorHeight, baseRun, rise, treadDepth);
  drawCutSummary({
    floorHeight,
    baseRun,
    stairRailLength,
    segmentRailLength,
    segments,
    railLength,
    railHeight,
    postCount,
    balusterLengthEstimate,
    profileWeight
  });
}

function setStatus(text, type = "") {
  $("status").textContent = text;
  $("status").className = `status${type ? ` ${type}` : ""}`;
}

function drawDiagram(floorHeight, baseRun, rise, treadDepth) {
  const group = $("diagramStairs");
  group.innerHTML = "";

  const left = 70;
  const bottom = 220;
  const stepCount = number($("stepCount").value);
  const scaleX = 560 / Math.max(baseRun, 1);
  const scaleY = 180 / Math.max(floorHeight, 1);

  for (let index = 0; index < stepCount; index++) {
    const x = left + index * treadDepth * scaleX;
    const y = bottom - (index + 1) * rise * scaleY;
    const width = Math.max(1, treadDepth * scaleX);
    const height = rise * scaleY;
    const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    rect.setAttribute("x", x.toFixed(2));
    rect.setAttribute("y", y.toFixed(2));
    rect.setAttribute("width", width.toFixed(2));
    rect.setAttribute("height", height.toFixed(2));
    rect.setAttribute("class", "step-fill");
    group.appendChild(rect);
  }

  const railTopY = bottom - floorHeight * scaleY - 28;
  const rail = $("diagramRail");
  rail.setAttribute("x1", left);
  rail.setAttribute("y1", bottom - 28);
  rail.setAttribute("x2", left + baseRun * scaleX);
  rail.setAttribute("y2", railTopY);

  $("diagramRise").textContent = `Yükseklik: ${floorHeight.toFixed(1)} cm`;
  $("diagramRun").textContent = `Yatay: ${baseRun.toFixed(1)} cm`;
}

function drawCutSummary(data) {
  const entries = [
    ["Ana eğik küpeşte", cm(data.stairRailLength)],
    ["Ek segment profil toplamı", cm(data.segmentRailLength)],
    ["Toplam küpeşte profil", cm(data.railLength)],
    ["Dikmeler", `${data.postCount} × ${cm(data.railHeight)}`],
    ["Dikme profil toplamı", cm(data.balusterLengthEstimate)],
    ["Tahmini profil ağırlığı", formatKg(data.profileWeight)]
  ];

  $("cutSummary").innerHTML = entries
    .map(([label, value]) => `<div><span>${label}</span><strong>${value}</strong></div>`)
    .join("");
}

inputs.forEach((id) => $(id).addEventListener("input", calculate));
$("railHeightType").addEventListener("change", calculate);
$("addSegment").addEventListener("click", () => {
  createSegment();
  calculate();
});
$("printButton").addEventListener("click", () => window.print());

createSegment({ name: "Ara dinlenme", length: 100, rise: 0 });
calculate();
