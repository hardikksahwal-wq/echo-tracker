// app.js
document.addEventListener('DOMContentLoaded', () => {
    lucide.createIcons();
    
    const tabs = document.querySelectorAll('.nav-item');
    const panes = document.querySelectorAll('.tab-pane');
    
    // Maps
    let myMap, myMarker;
    let ipMap, ipMarker;
    
    // Tab Switching
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            panes.forEach(p => p.classList.remove('active'));
            
            tab.classList.add('active');
            const target = tab.getAttribute('data-tab');
            document.getElementById(target).classList.add('active');
            
            // Invalidate map sizes when they become visible
            if (target === 'my-location' && myMap) {
                setTimeout(() => myMap.invalidateSize(), 100);
            }
            if (target === 'ip-lookup' && ipMap) {
                setTimeout(() => ipMap.invalidateSize(), 100);
            }
            if (target === 'live-logs') {
                renderLogs();
            }
        });
    });

    // --- My Location (GPS) ---
    const btnLocateMe = document.getElementById('btn-locate-me');
    btnLocateMe.addEventListener('click', acquireDeviceLocation);

    function initMyMap(lat, lng) {
        if (!myMap) {
            myMap = L.map('my-map').setView([lat, lng], 15);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                className: 'map-tiles'
            }).addTo(myMap);
            myMarker = L.marker([lat, lng]).addTo(myMap);
        } else {
            myMap.setView([lat, lng], 15);
            myMarker.setLatLng([lat, lng]);
        }
    }

    function acquireDeviceLocation() {
        const overlay = document.getElementById('my-map-overlay');
        overlay.classList.remove('hidden');
        
        if (!navigator.geolocation) {
            alert('Geolocation is not supported by your browser');
            overlay.classList.add('hidden');
            return;
        }

        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude, accuracy, altitude, speed, heading } = position.coords;
                
                document.getElementById('my-lat').textContent = latitude.toFixed(6);
                document.getElementById('my-lng').textContent = longitude.toFixed(6);
                document.getElementById('my-acc').textContent = `± ${Math.round(accuracy)} meters`;
                document.getElementById('my-alt').textContent = altitude ? `${Math.round(altitude)} m` : 'N/A';
                document.getElementById('my-spd').textContent = speed ? `${speed.toFixed(2)} m/s` : 'N/A';
                document.getElementById('my-hdg').textContent = heading ? `${Math.round(heading)}°` : 'N/A';

                overlay.classList.add('hidden');
                initMyMap(latitude, longitude);
            },
            (error) => {
                alert(`Error getting location: ${error.message}`);
                overlay.classList.add('hidden');
            },
            { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
        );
    }

    // --- IP Lookup ---
    const btnSearchIp = document.getElementById('btn-search-ip');
    const inputIp = document.getElementById('ip-search-input');

    function initIpMap(lat, lng) {
        if (!ipMap) {
            ipMap = L.map('ip-map').setView([lat, lng], 10);
            L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
                attribution: '© OpenStreetMap contributors',
                className: 'map-tiles'
            }).addTo(ipMap);
            ipMarker = L.marker([lat, lng]).addTo(ipMap);
        } else {
            ipMap.setView([lat, lng], 10);
            ipMarker.setLatLng([lat, lng]);
        }
    }

    btnSearchIp.addEventListener('click', async () => {
        const query = inputIp.value.trim();
        const overlay = document.getElementById('ip-map-overlay');
        
        btnSearchIp.innerHTML = '<div class="spinner" style="width:20px;height:20px;border-width:2px;"></div>';
        btnSearchIp.disabled = true;

        try {
            const url = query ? `https://ipapi.co/${query}/json/` : 'https://ipapi.co/json/';
            const response = await fetch(url);
            const data = await response.json();

            if (data.error) {
                throw new Error(data.reason || 'Lookup failed');
            }

            document.getElementById('ip-query').textContent = data.ip;
            document.getElementById('ip-isp').textContent = data.org || data.asn || '--';
            document.getElementById('ip-org').textContent = data.org || '--';
            document.getElementById('ip-country').textContent = `${data.country_name} (${data.country})`;
            document.getElementById('ip-city').textContent = `${data.city}, ${data.region}`;
            document.getElementById('ip-zip').textContent = data.postal || '--';
            document.getElementById('ip-tz').textContent = data.timezone || '--';

            if (data.latitude && data.longitude) {
                overlay.classList.add('hidden');
                initIpMap(data.latitude, data.longitude);
            } else {
                overlay.classList.remove('hidden');
                overlay.innerHTML = '<p>No coordinates available for this IP.</p>';
            }
        } catch (error) {
            alert(`IP Lookup Error: ${error.message}`);
        } finally {
            btnSearchIp.textContent = 'Trace';
            btnSearchIp.disabled = false;
        }
    });

    // --- Session ID ---
    let sessionId = localStorage.getItem('echo_session');
    if (!sessionId) {
        sessionId = 'echo-' + Math.random().toString(36).substr(2, 9);
        localStorage.setItem('echo_session', sessionId);
    }

    // --- Link Generator ---
    const btnGenerate = document.getElementById('btn-generate-link');
    const resultBox = document.getElementById('generated-result');
    const outputLink = document.getElementById('output-link');
    const btnCopy = document.getElementById('btn-copy-link');
    const btnOpen = document.getElementById('btn-open-link');

    btnGenerate.addEventListener('click', () => {
        const campaign = document.getElementById('link-campaign').value || 'Default';
        const title = document.getElementById('link-title').value || 'Shared Link';
        const redirect = document.getElementById('link-redirect').value;
        const baseUrlInput = document.getElementById('link-base-url').value.trim();

        // Generate base URL
        let basePath = '';
        if (baseUrlInput) {
            basePath = baseUrlInput;
        } else {
            const currentUrl = window.location.href;
            basePath = currentUrl.substring(0, currentUrl.lastIndexOf('/')) + '/tracker.html';
        }

        // Generate parameters
        const params = new URLSearchParams();
        params.set('session', sessionId);
        params.set('c', campaign);
        params.set('t', title);
        if (redirect) params.set('r', redirect);

        const link = `${basePath}?${params.toString()}`;

        outputLink.value = link;
        btnOpen.href = link;
        resultBox.classList.remove('hidden');
    });

    btnCopy.addEventListener('click', () => {
        outputLink.select();
        document.execCommand('copy');
        
        const original = btnCopy.innerHTML;
        btnCopy.innerHTML = '<i data-lucide="check" style="color:#55efc4"></i>';
        lucide.createIcons();
        setTimeout(() => {
            btnCopy.innerHTML = original;
            lucide.createIcons();
        }, 2000);
    });

    // --- Live Logs (Cross-Device via ntfy.sh) ---
    function renderLogs() {
        const logs = JSON.parse(localStorage.getItem('tracking_logs') || '[]');
        const tbody = document.getElementById('logs-body');
        const emptyState = document.getElementById('logs-empty');
        const table = document.getElementById('logs-table');
        const countBadge = document.getElementById('log-count');

        countBadge.textContent = logs.length;

        if (logs.length === 0) {
            emptyState.classList.remove('hidden');
            table.style.display = 'none';
            tbody.innerHTML = '';
            return;
        }

        emptyState.classList.add('hidden');
        table.style.display = 'table';
        tbody.innerHTML = '';

        // Sort descending by timestamp
        logs.sort((a, b) => b.timestamp - a.timestamp);

        logs.forEach(log => {
            const tr = document.createElement('tr');
            const date = new Date(log.timestamp).toLocaleString();
            
            const coordsStr = log.lat ? `${log.lat.toFixed(5)}, ${log.lng.toFixed(5)}<br><small style="color:var(--text-muted)">±${Math.round(log.accuracy)}m</small>` : 'Permission Denied';
            
            tr.innerHTML = `
                <td>${date}</td>
                <td><span style="background:var(--primary-glow);padding:4px 8px;border-radius:4px;font-size:12px;">${log.campaign}</span></td>
                <td><strong>${log.ip || 'Unknown'}</strong></td>
                <td>${log.city || ''} ${log.country || 'Unknown'}</td>
                <td>${coordsStr}</td>
            `;
            tbody.appendChild(tr);
        });
    }

    // Subscribe to ntfy.sh for real-time remote logs
    const eventSource = new EventSource(`https://ntfy.sh/${sessionId}/sse`);
    eventSource.onmessage = (e) => {
        const data = JSON.parse(e.data);
        if (data.event === 'message') {
            try {
                const logData = JSON.parse(data.message);
                const logs = JSON.parse(localStorage.getItem('tracking_logs') || '[]');
                logs.push(logData);
                localStorage.setItem('tracking_logs', JSON.stringify(logs));
                
                // Show notification if page is not focused
                if (document.hidden && Notification.permission === "granted") {
                    new Notification("New Location Log Intercepted", {
                        body: `Target IP: ${logData.ip}`
                    });
                }
                
                renderLogs();
            } catch (err) {
                console.error("Failed to parse log message", err);
            }
        }
    };

    // Request notification permission for alerts
    if ("Notification" in window && Notification.permission === "default") {
        Notification.requestPermission();
    }

    document.getElementById('btn-clear-logs').addEventListener('click', () => {
        if(confirm('Clear all intercepted logs?')) {
            localStorage.removeItem('tracking_logs');
            renderLogs();
        }
    });

    // Initial render
    renderLogs();
});
