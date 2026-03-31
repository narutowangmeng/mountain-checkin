class MountainApp {
  constructor() {
    this.spots = [];
    this.userLat = null;
    this.userLng = null;
    this.currentDistrict = 'all';
    this.currentAltitude = 'all';
    this.currentDifficulty = 'all';
    this.searchKeyword = '';
    this.isComposing = false;
    
    this.init();
  }

  async init() {
    await this.loadData();
    this.initLocation();
    this.bindEvents();
  }

  async loadData() {
    try {
      const response = await fetch('data/spots.json');
      const data = await response.json();
      this.spots = data.spots;
      this.renderDistrictFilter();
      this.renderAltitudeFilter();
      this.renderDifficultyFilter();
      this.renderNearbyList();
      this.renderDistrictList();
      this.renderAltitudeList();
      this.renderDifficultyList();
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      document.getElementById('loading').classList.add('hidden');
    }
  }

  initLocation() {
    const bar = document.getElementById('locationBar');
    const text = document.getElementById('locationText');
    const isWeChat = /MicroMessenger/i.test(navigator.userAgent);
    const isSecureContextLike = window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1';

    if (isWeChat && !isSecureContextLike) {
      text.textContent = '微信内非 HTTPS，已使用默认位置';
      bar.classList.add('error');
      this.useDefaultLocation();
      return;
    }

    if (!navigator.geolocation) {
      text.textContent = isWeChat ? '微信环境定位不可用，已使用默认位置' : '浏览器不支持定位';
      bar.classList.add('error');
      this.useDefaultLocation();
      return;
    }

    text.textContent = '正在定位...';

    navigator.geolocation.getCurrentPosition(
      (position) => {
        this.userLat = position.coords.latitude;
        this.userLng = position.coords.longitude;
        
        this.spots.forEach(spot => {
          spot.distance = this.calculateDistance(
            this.userLat, this.userLng,
            spot.latitude, spot.longitude
          );
        });
        
        text.textContent = '定位成功';
        bar.classList.add('success');
        this.renderNearbyList();
        this.renderDistrictList();
        this.renderAltitudeList();
        this.renderDifficultyList();
      },
      (error) => {
        let msg = '定位失败';
        switch(error.code) {
          case error.PERMISSION_DENIED: msg = isWeChat ? '微信未授权定位，已使用默认位置' : '已使用默认位置'; break;
          case error.POSITION_UNAVAILABLE: msg = '无法获取位置'; break;
          case error.TIMEOUT: msg = '定位超时'; break;
        }
        text.textContent = msg;
        bar.classList.add('error');
        this.useDefaultLocation();
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 300000 }
    );
  }

  useDefaultLocation() {
    this.userLat = 32.0603;
    this.userLng = 118.7969;
    this.spots.forEach(spot => {
      spot.distance = this.calculateDistance(
        this.userLat, this.userLng,
        spot.latitude, spot.longitude
      );
    });
    this.renderNearbyList();
    this.renderAltitudeList();
    this.renderDifficultyList();
  }

  getFilteredSpots(baseList) {
    if (!this.searchKeyword) return baseList;
    const kw = this.searchKeyword;
    return baseList.filter(s =>
      s.name.toLowerCase().includes(kw) ||
      s.alias.toLowerCase().includes(kw) ||
      s.district.toLowerCase().includes(kw) ||
      s.features.some(f => f.toLowerCase().includes(kw))
    );
  }

  getAltitudeLevel(altitude) {
    if (altitude < 100) return '100m以下';
    if (altitude < 300) return '100-299m';
    if (altitude < 500) return '300-499m';
    return '500m以上';
  }

  calculateDistance(lat1, lng1, lat2, lng2) {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  formatDistance(km) {
    if (km < 1) return Math.round(km * 1000) + 'm';
    if (km < 10) return km.toFixed(1) + 'km';
    return Math.round(km) + 'km';
  }

  bindEvents() {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });

    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('compositionstart', () => {
      this.isComposing = true;
    });
    searchInput.addEventListener('compositionend', (e) => {
      this.isComposing = false;
      this.handleSearch(e.target.value);
    });
    searchInput.addEventListener('input', (e) => {
      if (!this.isComposing) this.handleSearch(e.target.value);
    });
    searchInput.addEventListener('search', (e) => {
      this.handleSearch(e.target.value);
    });
    searchInput.addEventListener('change', (e) => {
      this.handleSearch(e.target.value);
    });

    document.getElementById('modalBack').addEventListener('click', () => {
      this.closeModal();
    });

    document.getElementById('spotModal').addEventListener('click', (e) => {
      if (e.target.id === 'spotModal') {
        this.closeModal();
      }
    });
  }

  switchTab(tabName) {
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.toggle('active', content.id === tabName + 'Tab');
    });
  }

  renderDistrictFilter() {
    const districts = [...new Set(this.spots.map(s => s.district))].sort();
    const container = document.getElementById('districtFilter');
    
    let html = `<button class="district-btn active" data-district="all">全部</button>`;
    districts.forEach(d => {
      html += `<button class="district-btn" data-district="${d}">${d}</button>`;
    });
    container.innerHTML = html;

    container.querySelectorAll('.district-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.district-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentDistrict = btn.dataset.district;
        this.renderDistrictList();
      });
    });
  }

  renderNearbyList() {
    const container = document.getElementById('nearbyList');
    let list = this.getFilteredSpots([...this.spots]);

    const sorted = list.sort((a, b) => (a.distance || 999) - (b.distance || 999));
    const nearby = sorted.slice(0, 10);
    
    if (nearby.length === 0) {
      container.innerHTML = this.getEmptyHTML();
      return;
    }

    container.innerHTML = nearby.map((spot, i) => this.createCard(spot, i + 1)).join('');
    this.bindCards(container);
  }

  renderDistrictList() {
    const container = document.getElementById('districtList');
    let filtered = this.currentDistrict === 'all' 
      ? this.spots 
      : this.spots.filter(s => s.district === this.currentDistrict);
    
    filtered = this.getFilteredSpots(filtered);

    if (filtered.length === 0) {
      container.innerHTML = this.getEmptyHTML();
      return;
    }

    container.innerHTML = filtered.map(spot => this.createCard(spot)).join('');
    this.bindCards(container);
  }

  renderAltitudeFilter() {
    const levels = ['100m以下', '100-299m', '300-499m', '500m以上'];
    const container = document.getElementById('altitudeFilter');

    let html = `<button class="district-btn active" data-altitude="all">全部</button>`;
    levels.forEach(level => {
      html += `<button class="district-btn" data-altitude="${level}">${level}</button>`;
    });
    container.innerHTML = html;

    container.querySelectorAll('.district-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.district-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentAltitude = btn.dataset.altitude;
        this.renderAltitudeList();
      });
    });
  }

  renderAltitudeList() {
    const container = document.getElementById('altitudeList');
    let filtered = this.currentAltitude === 'all'
      ? [...this.spots]
      : this.spots.filter(s => this.getAltitudeLevel(s.altitude) === this.currentAltitude);

    filtered = this.getFilteredSpots(filtered);
    filtered.sort((a, b) => b.altitude - a.altitude);

    if (filtered.length === 0) {
      container.innerHTML = this.getEmptyHTML();
      return;
    }

    container.innerHTML = filtered.map(spot => this.createCard(spot)).join('');
    this.bindCards(container);
  }

  renderDifficultyFilter() {
    const levels = ['简单', '中等', '困难'];
    const container = document.getElementById('difficultyFilter');

    let html = `<button class="district-btn active" data-difficulty="all">全部</button>`;
    levels.forEach(level => {
      html += `<button class="district-btn" data-difficulty="${level}">${level}</button>`;
    });
    container.innerHTML = html;

    container.querySelectorAll('.district-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('.district-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentDifficulty = btn.dataset.difficulty;
        this.renderDifficultyList();
      });
    });
  }

  renderDifficultyList() {
    const container = document.getElementById('difficultyList');
    let filtered = this.currentDifficulty === 'all'
      ? [...this.spots]
      : this.spots.filter(s => s.difficulty === this.currentDifficulty);

    filtered = this.getFilteredSpots(filtered);

    const order = { '简单': 1, '中等': 2, '困难': 3 };
    filtered.sort((a, b) => (order[a.difficulty] || 99) - (order[b.difficulty] || 99));

    if (filtered.length === 0) {
      container.innerHTML = this.getEmptyHTML();
      return;
    }

    container.innerHTML = filtered.map(spot => this.createCard(spot)).join('');
    this.bindCards(container);
  }

  createCard(spot, rank = 0) {
    const distance = spot.distance ? this.formatDistance(spot.distance) : '';
    const rankClass = rank <= 3 ? 'top' : '';
    
    return `
      <article class="spot-card" data-id="${spot.id}">
        <div class="spot-img-wrap">
          <img class="spot-img" src="${spot.image}" alt="${spot.name}" loading="lazy" onerror="this.src='https://picsum.photos/400/360?gray'">
          ${rank ? `<div class="spot-rank ${rankClass}">${rank}</div>` : ''}
        </div>
        <div class="spot-info">
          <div class="spot-name-row">
            <h3 class="spot-name">${spot.name}</h3>
            <span class="spot-district-tag">${spot.district}</span>
          </div>
          <div class="spot-stats">
            <span class="spot-stat"><strong>${spot.altitude}</strong>m</span>
            <span class="spot-stat">⏱️ ${spot.duration}</span>
            <span class="spot-stat">📊 ${spot.difficulty}</span>
            ${distance ? `<span class="spot-stat spot-distance-tag">🚗 ${distance}</span>` : ''}
          </div>
          <p class="spot-brief">${spot.description}</p>
        </div>
      </article>
    `;
  }

  bindCards(container) {
    container.querySelectorAll('.spot-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = parseInt(card.dataset.id);
        const spot = this.spots.find(s => s.id === id);
        if (spot) this.showModal(spot);
      });
    });
  }

  showModal(spot) {
    const modal = document.getElementById('spotModal');
    
    document.getElementById('modalImg').src = spot.image;
    document.getElementById('modalTitle').textContent = spot.name;
    document.getElementById('modalAlias').textContent = spot.alias && spot.alias !== '无' ? `别名：${spot.alias}` : '';
    document.getElementById('modalDistrict').textContent = spot.district;
    document.getElementById('modalAltitude').textContent = spot.altitude + ' 米';
    document.getElementById('modalDuration').textContent = spot.duration;
    document.getElementById('modalDifficulty').textContent = spot.difficulty;
    document.getElementById('modalDesc').textContent = spot.description;
    
    document.getElementById('modalTags').innerHTML = spot.alias && spot.alias !== '无' 
      ? `<span class="modal-tag">别名：${spot.alias}</span>` 
      : '';
    
    document.getElementById('modalFeatures').innerHTML = 
      spot.features.map(f => `<span class="feature-chip">${f}</span>`).join('');
    
    modal.classList.add('show');
    document.body.style.overflow = 'hidden';
  }

  closeModal() {
    document.getElementById('spotModal').classList.remove('show');
    document.body.style.overflow = '';
  }

  handleSearch(keyword) {
    this.searchKeyword = keyword.trim().toLowerCase();
    this.renderNearbyList();
    this.renderDistrictList();
    this.renderAltitudeList();
    this.renderDifficultyList();
  }

  getEmptyHTML() {
    return `
      <div class="empty">
        <div class="empty-icon">⛰️</div>
        <p>暂无数据</p>
      </div>
    `;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new MountainApp();
});
