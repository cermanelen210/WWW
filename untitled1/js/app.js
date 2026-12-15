(() => {
  const STORAGE_KEY = 'kde-je-santa-reporty-v1';
  const samples = [
    { id: 'demo-1', place: 'Staroměstské náměstí, Praha', lat: 50.0875, lng: 14.4213, seenAt: '2026-12-24T18:20', story: 'Červený kabát, rolničky a na střeše čekaly sáně. Zamával a zmizel směrem na sever!', author: 'Terezka', demo: true },
    { id: 'demo-2', place: 'Náměstí Svobody, Brno', lat: 49.1948, lng: 16.6081, seenAt: '2026-12-24T19:05', story: 'U kašny se na chvíli zastavili tři sobi. Rudolfovi svítil nos až na druhý konec náměstí.', author: 'Kuba', demo: true },
    { id: 'demo-3', place: 'Ještěd, Liberec', lat: 50.7328, lng: 14.9850, seenAt: '2026-12-24T17:42', story: 'Viděli jsme světýlka nad hřebenem. Sáně letěly tak rychle, že po nich zbyla jen třpytivá stopa.', author: 'Anička', demo: true },
    { id: 'demo-4', place: 'Náměstí Přemysla Otakara II., České Budějovice', lat: 48.9747, lng: 14.4743, seenAt: '2026-12-24T20:10', story: 'Santa si u stromku doplnil zásoby cukroví. Elfové potvrdili, že šlo o důležitou zastávku.', author: 'Filip', demo: true }
  ];
  const map = L.map('map', { scrollWheelZoom: false }).setView([49.85, 15.45], 7);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(map);
  const icon = L.divIcon({ className: '', html: '<span class="santa-pin" aria-hidden="true">🎅</span>', iconSize: [37, 37], iconAnchor: [18, 18], popupAnchor: [0, -19] });
  const markerLayer = L.layerGroup().addTo(map);
  let reports = readReports();
  let selected = null;
  let selectionMarker = null;
  let locationSource = null;
  let toastTimer;
  const reportDialog = document.getElementById('report-dialog');
  const detailDialog = document.getElementById('detail-dialog');
  const form = document.getElementById('report-form');

  function readReports() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
    catch { return []; }
  }
  function allReports() { return [...samples, ...reports].sort((a, b) => new Date(b.seenAt) - new Date(a.seenAt)); }
  function renderMarkers() {
    markerLayer.clearLayers();
    const items = allReports();
    items.forEach(item => {
      const marker = L.marker([item.lat, item.lng], { icon, title: `Santa spatřen: ${item.place}` }).addTo(markerLayer);
      marker.on('click', () => { sayHoHoHo(); showDetails(item); });
      marker.bindTooltip(item.place, { direction: 'top', offset: [0, -17] });
    });
    document.getElementById('report-count').textContent = items.length;
  }
  function sayHoHoHo() {
    if (!('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const voice = new SpeechSynthesisUtterance('Ho, ho, ho!');
    voice.lang = 'en-US'; voice.rate = 0.78; voice.pitch = 0.8;
    window.speechSynthesis.speak(voice);
  }
  function showDetails(item) {
    const content = document.getElementById('detail-content');
    const date = item.seenAt ? new Date(item.seenAt).toLocaleString('cs-CZ', { dateStyle: 'long', timeStyle: 'short' }) : 'Čas neznámý';
    content.innerHTML = '<p class="eyebrow">🎄 ELFÍ ZÁZNAM</p><p class="detail-place"></p><h2 id="detail-title">Santa byl <em>spatřen!</em></h2><p class="detail-date"></p><p class="detail-story"></p><div class="detail-media"></div><p class="detail-empty"></p>';
    content.querySelector('.detail-place').textContent = item.place;
    content.querySelector('.detail-date').textContent = `🕒 ${date}${item.author ? ` · od ${item.author}` : ''}`;
    content.querySelector('.detail-story').textContent = item.story || 'Svědek nepřidal žádný popis. Rolničky ale prý slyšet byly!';
    const media = content.querySelector('.detail-media');
    if (item.photo) { const image = new Image(); image.className = 'detail-photo'; image.alt = 'Fotka přiložená ke svědectví'; image.src = item.photo; media.append(image); }
    content.querySelector('.detail-empty').textContent = item.demo ? 'Ukázkové svědectví pro předvedení mapy.' : '';
    detailDialog.showModal();
  }
  function announce(message) {
    const toast = document.getElementById('toast'); toast.textContent = message; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 3200);
  }
  function setSelectedLocation(latlng, source = 'map') {
    selected = latlng;
    locationSource = source;
    document.getElementById('lat').value = latlng.lat.toFixed(6);
    document.getElementById('lng').value = latlng.lng.toFixed(6);
    document.getElementById('chosen-place').textContent = `📍 Vybráno: ${latlng.lat.toFixed(4)}, ${latlng.lng.toFixed(4)}`;
    if (selectionMarker) selectionMarker.remove();
    selectionMarker = L.circleMarker([latlng.lat, latlng.lng], { radius: 8, color: '#fffdf7', weight: 3, fillColor: '#c44335', fillOpacity: 1 }).addTo(map).bindTooltip('Vybrané místo setkání').openTooltip();
    announce('Místo vybráno. Teď otevři formulář svědectví.');
  }
  map.on('click', event => { if (!reportDialog.open) setSelectedLocation(event.latlng); });
  const placeInput = document.getElementById('place');
  const addressSuggestions = document.getElementById('address-suggestions');
  let suggestionResults = [];
  let autocompleteTimer;
  let autocompleteRequest = 0;
  function closeAddressSuggestions() {
    addressSuggestions.hidden = true;
    placeInput.setAttribute('aria-expanded', 'false');
    addressSuggestions.replaceChildren();
  }
  function addressLabel(properties) {
    const streetLine = [properties.street, properties.housenumber].filter(Boolean).join(' ');
    const locality = properties.city || properties.town || properties.village || properties.locality || properties.district;
    return [properties.name, streetLine, properties.postcode, locality, properties.state]
      .filter((part, index, list) => part && list.indexOf(part) === index)
      .join(', ');
  }
  placeInput.addEventListener('input', () => {
    const query = placeInput.value.trim();
    if (locationSource === 'address') {
      selected = null;
      locationSource = null;
      document.getElementById('lat').value = '';
      document.getElementById('lng').value = '';
      document.getElementById('chosen-place').textContent = '📍 Vyber adresu z nabídky nebo klikni do mapy.';
      if (selectionMarker) { selectionMarker.remove(); selectionMarker = null; }
    }
    clearTimeout(autocompleteTimer);
    const requestId = ++autocompleteRequest;
    if (query.length < 3) { closeAddressSuggestions(); return; }
    autocompleteTimer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: query, limit: '5', lang: 'cs', lat: '49.85', lon: '15.45', bbox: '12,48.5,18.9,51.2' });
        const response = await fetch(`https://photon.komoot.io/api/?${params}`);
        if (!response.ok) throw new Error('Vyhledávání adres teď není dostupné.');
        const result = await response.json();
        if (requestId !== autocompleteRequest) return;
        suggestionResults = (result.features || []).filter(feature => feature.geometry?.coordinates && addressLabel(feature.properties || {}));
        addressSuggestions.replaceChildren();
        if (!suggestionResults.length) {
          const empty = document.createElement('li'); empty.className = 'suggestion-empty'; empty.textContent = 'Žádná adresa se nenašla. Zkus jiné zadání.'; addressSuggestions.append(empty);
        } else {
          suggestionResults.forEach((feature, index) => {
            const item = document.createElement('li');
            const option = document.createElement('button'); option.type = 'button'; option.role = 'option'; option.dataset.index = String(index);
            option.textContent = addressLabel(feature.properties);
            item.append(option); addressSuggestions.append(item);
          });
        }
        addressSuggestions.hidden = false;
        placeInput.setAttribute('aria-expanded', 'true');
      } catch {
        if (requestId === autocompleteRequest) { closeAddressSuggestions(); announce('Našeptávání adres je teď nedostupné. Můžeš vybrat bod přímo na mapě.'); }
      }
    }, 350);
  });
  addressSuggestions.addEventListener('pointerdown', event => {
    if (event.target.closest('button[data-index]')) event.preventDefault();
  });
  addressSuggestions.addEventListener('click', event => {
    const option = event.target.closest('button[data-index]');
    if (!option) return;
    const feature = suggestionResults[Number(option.dataset.index)];
    if (!feature) return;
    const [lng, lat] = feature.geometry.coordinates;
    placeInput.value = addressLabel(feature.properties);
    closeAddressSuggestions();
    setSelectedLocation({ lat: Number(lat), lng: Number(lng) }, 'address');
    map.setView([Number(lat), Number(lng)], 14);
  });
  placeInput.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAddressSuggestions();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('#place') && !event.target.closest('#address-suggestions')) closeAddressSuggestions();
  });

  document.getElementById('open-form').addEventListener('click', () => {
    form.reset();
    if (selected) {
      document.getElementById('lat').value = selected.lat.toFixed(6);
      document.getElementById('lng').value = selected.lng.toFixed(6);
      document.getElementById('chosen-place').textContent = `📍 Vybráno: ${selected.lat.toFixed(4)}, ${selected.lng.toFixed(4)}`;
    } else {
      document.getElementById('lat').value = '';
      document.getElementById('lng').value = '';
      document.getElementById('chosen-place').textContent = '📍 Místo zatím není vybrané — zavři formulář a klikni do mapy.';
    }
    reportDialog.showModal();
  });
  document.getElementById('close-form').addEventListener('click', () => reportDialog.close());
  detailDialog.addEventListener('click', event => {
    if (event.target.closest('#close-detail') || event.target === detailDialog) detailDialog.close();
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    const data = new FormData(form);
    const file = document.getElementById('photo').files[0];
    if (file && file.size > 1400000) { announce('Fotka je moc velká. Vyber prosím obrázek do 1,4 MB.'); return; }
    const save = photo => {
      const entry = { id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()), place: String(data.get('place')).trim(), lat: Number(data.get('lat')), lng: Number(data.get('lng')), seenAt: String(data.get('seenAt')), story: String(data.get('story') || '').trim(), author: 'svědek od sobů', photo };
      if (!Number.isFinite(entry.lat) || !Number.isFinite(entry.lng) || !entry.seenAt) { announce('Doplň prosím místo do mapy a čas setkání.'); return; }
      try { reports.push(entry); localStorage.setItem(STORAGE_KEY, JSON.stringify(reports)); }
      catch { reports.pop(); announce('Prohlížeč už nemá místo na další fotku. Zkus menší obrázek.'); return; }
      renderMarkers(); reportDialog.close(); map.setView([entry.lat, entry.lng], Math.max(map.getZoom(), 9)); sayHoHoHo(); announce('Jupí! Svědectví je na mapě. Ho ho ho!');
    };
    if (file) { const reader = new FileReader(); reader.onload = () => save(String(reader.result)); reader.onerror = () => announce('Fotku se nepodařilo načíst.'); reader.readAsDataURL(file); }
    else save('');
  });
  renderMarkers();
})();


