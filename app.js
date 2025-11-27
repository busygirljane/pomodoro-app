// 앱 상태 관리
const appState = {
    currentScreen: 'goalScreen',
    currentGoal: '',
    currentCategory: 'study',
    workDuration: 25 * 60, // 초 단위
    breakDuration: 5 * 60,
    remainingTime: 25 * 60,
    isRunning: false,
    timerInterval: null,
    currentPomodoroId: null,
    statsCache: null,
    currentPeriod: 'day',
    wakeLock: null
};

// 카테고리 아이콘 매핑
const categoryEmojis = {
    study: '◆',
    work: '■',
    exercise: '▲',
    reading: '▣',
    hobby: '◉',
    other: '●'
};

const categoryNames = {
    study: '학습',
    work: '업무',
    exercise: '운동',
    reading: '독서',
    hobby: '취미',
    other: '기타'
};

// DOM 요소
let elements = {};

// 앱 초기화
async function initApp() {
    // DOM 요소 가져오기
    cacheElements();

    // IndexedDB 초기화
    try {
        await pomodoroDb.init();
        console.log('데이터베이스 초기화 완료');
    } catch (error) {
        console.error('데이터베이스 초기화 실패:', error);
        alert('데이터베이스를 초기화할 수 없습니다. 브라우저를 확인해주세요.');
        return;
    }

    // 이벤트 리스너 등록
    setupEventListeners();

    // 알림음 생성
    setupAlarmSound();

    // 초기 화면 표시
    showScreen('goalScreen');
}

// DOM 요소 캐싱
function cacheElements() {
    elements = {
        // 목표 설정 화면
        goalInput: document.getElementById('goalInput'),
        categorySelect: document.getElementById('categorySelect'),
        presetButtons: document.querySelectorAll('.preset-btn'),
        startBtn: document.getElementById('startBtn'),

        // 타이머 화면
        timerScreen: document.getElementById('timerScreen'),
        backToGoal: document.getElementById('backToGoal'),
        currentGoalText: document.getElementById('currentGoalText'),
        currentCategory: document.getElementById('currentCategory'),
        timerMinutes: document.getElementById('timerMinutes'),
        timerSeconds: document.getElementById('timerSeconds'),
        progressCircle: document.querySelector('.progress-ring-circle'),
        pauseBtn: document.getElementById('pauseBtn'),
        resumeBtn: document.getElementById('resumeBtn'),
        stopBtn: document.getElementById('stopBtn'),

        // 달성도 입력 화면
        achievementScreen: document.getElementById('achievementScreen'),
        completedGoalText: document.getElementById('completedGoalText'),
        achievementSlider: document.getElementById('achievementSlider'),
        achievementValue: document.getElementById('achievementValue'),
        memoInput: document.getElementById('memoInput'),
        saveAchievementBtn: document.getElementById('saveAchievementBtn'),

        // 히스토리 화면
        historyScreen: document.getElementById('historyScreen'),
        categoryFilter: document.getElementById('categoryFilter'),
        historyList: document.getElementById('historyList'),

        // 통계 화면
        statsScreen: document.getElementById('statsScreen'),
        periodButtons: document.querySelectorAll('.period-btn'),
        totalPomodoros: document.getElementById('totalPomodoros'),
        totalTime: document.getElementById('totalTime'),
        avgAchievement: document.getElementById('avgAchievement'),
        categoryChart: document.getElementById('categoryChart'),
        achievementChart: document.getElementById('achievementChart'),

        // 네비게이션
        navButtons: document.querySelectorAll('.nav-btn'),

        // 알림음
        alarmSound: document.getElementById('alarmSound')
    };
}

// 이벤트 리스너 설정
function setupEventListeners() {
    // 프리셋 버튼
    elements.presetButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.presetButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            appState.workDuration = parseInt(btn.dataset.work) * 60;
            appState.breakDuration = parseInt(btn.dataset.break) * 60;
        });
    });

    // 시작 버튼
    elements.startBtn.addEventListener('click', startPomodoro);

    // 타이머 컨트롤
    elements.backToGoal.addEventListener('click', () => {
        if (confirm('타이머를 중단하고 돌아가시겠습니까?')) {
            stopTimer();
            showScreen('goalScreen');
        }
    });

    elements.pauseBtn.addEventListener('click', pauseTimer);
    elements.resumeBtn.addEventListener('click', resumeTimer);
    elements.stopBtn.addEventListener('click', handleStopWithSave);

    // 달성도 슬라이더
    elements.achievementSlider.addEventListener('input', (e) => {
        elements.achievementValue.textContent = e.target.value;
    });

    // 달성도 저장
    elements.saveAchievementBtn.addEventListener('click', saveAchievement);

    // 히스토리 필터
    elements.categoryFilter.addEventListener('change', loadHistory);

    // 통계 기간 버튼
    elements.periodButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            elements.periodButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            appState.currentPeriod = btn.dataset.period;
            loadStatistics();
        });
    });

    // 네비게이션
    elements.navButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            const screen = btn.dataset.screen;
            showScreen(screen);
        });
    });
}

// 화면 전환
function showScreen(screenName) {
    // 모든 화면 숨기기
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });

    // 선택한 화면 표시
    document.getElementById(screenName).classList.add('active');
    appState.currentScreen = screenName;

    // 네비게이션 버튼 활성화 상태 업데이트
    elements.navButtons.forEach(btn => {
        btn.classList.toggle('active', btn.dataset.screen === screenName);
    });

    // 화면별 초기화
    if (screenName === 'historyScreen') {
        loadHistory();
    } else if (screenName === 'statsScreen') {
        loadStatistics();
    }
}

// 뽀모도로 시작
function startPomodoro() {
    const goal = elements.goalInput.value.trim();

    if (!goal) {
        alert('목표를 입력해주세요!');
        elements.goalInput.focus();
        return;
    }

    appState.currentGoal = goal;
    appState.currentCategory = elements.categorySelect.value;
    appState.remainingTime = appState.workDuration;
    appState.isRunning = true;

    // 타이머 화면으로 전환
    showScreen('timerScreen');
    updateTimerDisplay();
    updateCurrentGoalDisplay();

    // 타이머 시작
    startTimer();
}

// 현재 목표 표시
function updateCurrentGoalDisplay() {
    elements.currentGoalText.textContent = appState.currentGoal;
    const emoji = categoryEmojis[appState.currentCategory];
    const name = categoryNames[appState.currentCategory];
    elements.currentCategory.textContent = `${emoji} ${name}`;
}

// 화면 꺼짐 방지 활성화
async function requestWakeLock() {
    try {
        if ('wakeLock' in navigator) {
            appState.wakeLock = await navigator.wakeLock.request('screen');
            console.log('화면 꺼짐 방지 활성화');

            appState.wakeLock.addEventListener('release', () => {
                console.log('화면 꺼짐 방지 해제');
            });
        }
    } catch (err) {
        console.log('화면 꺼짐 방지 실패:', err);
    }
}

// 화면 꺼짐 방지 해제
function releaseWakeLock() {
    if (appState.wakeLock !== null) {
        appState.wakeLock.release()
            .then(() => {
                appState.wakeLock = null;
            });
    }
}

// 타이머 시작
function startTimer() {
    const totalTime = appState.workDuration;
    const circumference = 2 * Math.PI * 150; // 반지름 150

    // 화면 꺼짐 방지 활성화
    requestWakeLock();

    appState.timerInterval = setInterval(() => {
        if (appState.isRunning) {
            appState.remainingTime--;

            // 프로그레스 바 업데이트
            const progress = appState.remainingTime / totalTime;
            const offset = circumference * (1 - progress);
            elements.progressCircle.style.strokeDasharray = `${circumference} ${circumference}`;
            elements.progressCircle.style.strokeDashoffset = offset;

            updateTimerDisplay();

            // 타이머 종료
            if (appState.remainingTime <= 0) {
                completePomodoro();
            }
        }
    }, 1000);
}

// 타이머 표시 업데이트
function updateTimerDisplay() {
    const minutes = Math.floor(appState.remainingTime / 60);
    const seconds = appState.remainingTime % 60;

    elements.timerMinutes.textContent = String(minutes).padStart(2, '0');
    elements.timerSeconds.textContent = String(seconds).padStart(2, '0');
}

// 타이머 일시정지
function pauseTimer() {
    appState.isRunning = false;
    elements.pauseBtn.classList.add('hidden');
    elements.resumeBtn.classList.remove('hidden');
}

// 타이머 재개
function resumeTimer() {
    appState.isRunning = true;
    elements.pauseBtn.classList.remove('hidden');
    elements.resumeBtn.classList.add('hidden');
}

// 타이머 중단
function stopTimer() {
    clearInterval(appState.timerInterval);
    appState.isRunning = false;
    appState.remainingTime = appState.workDuration;
    appState.timerInterval = null;
    elements.pauseBtn.classList.remove('hidden');
    elements.resumeBtn.classList.add('hidden');

    // 화면 꺼짐 방지 해제
    releaseWakeLock();
}

// 중단 버튼 처리 (무조건 기록에 저장)
function handleStopWithSave() {
    const elapsedTime = appState.workDuration - appState.remainingTime;

    // 10초 이상 진행했으면 무조건 저장
    if (elapsedTime >= 10) {
        stopTimer();
        saveInterruptedPomodoro(elapsedTime);
    } else {
        // 10초 미만은 그냥 중단
        stopTimer();
        showScreen('goalScreen');
    }
}

// 중단된 뽀모도로 저장
function saveInterruptedPomodoro(elapsedTime) {
    // 달성도 입력 화면으로 이동
    elements.completedGoalText.textContent = `${appState.currentGoal} (중단됨)`;
    elements.achievementSlider.value = 30; // 중단은 낮은 달성도 제안
    elements.achievementValue.textContent = '30';
    elements.memoInput.value = '';

    // 실제 소요 시간 저장
    appState.actualDuration = elapsedTime;
    appState.wasInterrupted = true;

    showScreen('achievementScreen');
}

// 뽀모도로 완료
function completePomodoro() {
    stopTimer();

    // 화면 꺼짐 방지 해제
    releaseWakeLock();

    // 알림음 재생
    playAlarmSound();

    // 진동 (지원되는 경우)
    if ('vibrate' in navigator) {
        navigator.vibrate([200, 100, 200]);
    }

    // 달성도 입력 화면으로 전환
    elements.completedGoalText.textContent = appState.currentGoal;
    elements.achievementSlider.value = 80; // 완료는 높은 달성도 제안
    elements.achievementValue.textContent = '80';
    elements.memoInput.value = '';

    appState.actualDuration = appState.workDuration;
    appState.wasInterrupted = false;

    showScreen('achievementScreen');
}

// 달성도 저장
async function saveAchievement() {
    const achievement = parseInt(elements.achievementSlider.value);
    const memo = elements.memoInput.value.trim();

    const pomodoroData = {
        goal: appState.currentGoal,
        category: appState.currentCategory,
        duration: appState.actualDuration || appState.workDuration,
        achievement: achievement,
        memo: memo,
        interrupted: appState.wasInterrupted || false
    };

    try {
        await pomodoroDb.addPomodoro(pomodoroData);

        // 입력 초기화
        elements.goalInput.value = '';
        appState.actualDuration = null;
        appState.wasInterrupted = false;

        // 완료 메시지
        alert('뽀모도로가 저장되었습니다! 🎉');

        // 홈 화면으로 이동
        showScreen('goalScreen');
    } catch (error) {
        console.error('저장 실패:', error);
        alert('저장에 실패했습니다. 다시 시도해주세요.');
    }
}

// 히스토리 로드
async function loadHistory() {
    const category = elements.categoryFilter.value;

    try {
        const pomodoros = await pomodoroDb.getPomodorosByCategory(category);
        displayHistory(pomodoros);
    } catch (error) {
        console.error('히스토리 로드 실패:', error);
        elements.historyList.innerHTML = '<div class="empty-state"><div class="empty-state-icon">✕</div><div class="empty-state-text">로드 실패</div></div>';
    }
}

// 히스토리 표시
function displayHistory(pomodoros) {
    if (pomodoros.length === 0) {
        elements.historyList.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">◇</div>
                <div class="empty-state-text">기록 없음</div>
            </div>
        `;
        return;
    }

    // 날짜별로 그룹화
    const groupedByDate = {};
    pomodoros.forEach(pomodoro => {
        const date = new Date(pomodoro.completedAt);
        const dateKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

        if (!groupedByDate[dateKey]) {
            groupedByDate[dateKey] = [];
        }
        groupedByDate[dateKey].push(pomodoro);
    });

    // HTML 생성
    let html = '';
    Object.keys(groupedByDate).sort().reverse().forEach(dateKey => {
        const items = groupedByDate[dateKey];
        const date = new Date(dateKey);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);

        let dateLabel;
        if (dateKey === `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`) {
            dateLabel = '오늘';
        } else if (dateKey === `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`) {
            dateLabel = '어제';
        } else {
            dateLabel = `${date.getMonth() + 1}월 ${date.getDate()}일`;
        }

        html += `<div class="history-date-group">`;
        html += `<div class="history-date">${dateLabel}</div>`;

        items.forEach(pomodoro => {
            const time = new Date(pomodoro.completedAt);
            const timeStr = `${String(time.getHours()).padStart(2, '0')}:${String(time.getMinutes()).padStart(2, '0')}`;
            const emoji = categoryEmojis[pomodoro.category];
            const categoryName = categoryNames[pomodoro.category];
            const duration = Math.round(pomodoro.duration / 60);
            const interruptedTag = pomodoro.interrupted ? ' <span style="color: #E57373; font-size: 0.8rem;">✕</span>' : '';

            html += `
                <div class="history-item" data-id="${pomodoro.id}">
                    <button class="delete-btn" onclick="deleteHistoryItem(${pomodoro.id})" title="삭제">✕</button>
                    <div class="history-header">
                        <div class="history-goal">${escapeHtml(pomodoro.goal)}${interruptedTag}</div>
                        <div class="history-time">${timeStr}</div>
                    </div>
                    <div class="history-meta">
                        <div class="history-category">${emoji} ${categoryName}</div>
                        <div class="history-achievement">${pomodoro.achievement}%</div>
                        <div style="font-size: 0.85rem; color: var(--text-secondary);">${duration}분</div>
                    </div>
                    ${pomodoro.memo ? `<div class="history-memo">"${escapeHtml(pomodoro.memo)}"</div>` : ''}
                </div>
            `;
        });

        html += `</div>`;
    });

    elements.historyList.innerHTML = html;
}

// 히스토리 아이템 삭제
async function deleteHistoryItem(id) {
    if (!confirm('이 기록을 삭제하시겠습니까?')) {
        return;
    }

    try {
        await pomodoroDb.deletePomodoro(id);

        // 삭제 애니메이션
        const item = document.querySelector(`[data-id="${id}"]`);
        if (item) {
            item.style.transition = 'all 0.3s ease';
            item.style.opacity = '0';
            item.style.transform = 'translateX(-20px)';

            setTimeout(() => {
                loadHistory(); // 히스토리 새로고침
            }, 300);
        }
    } catch (error) {
        console.error('삭제 실패:', error);
        alert('삭제에 실패했습니다.');
    }
}

// 통계 로드
async function loadStatistics() {
    try {
        const stats = await pomodoroDb.getStatistics(appState.currentPeriod);
        displayStatistics(stats);
    } catch (error) {
        console.error('통계 로드 실패:', error);
    }
}

// 통계 표시
function displayStatistics(stats) {
    // 요약 정보
    elements.totalPomodoros.textContent = stats.totalPomodoros;
    elements.totalTime.textContent = `${Math.round(stats.totalTime / 3600)}h`;
    elements.avgAchievement.textContent = `${stats.avgAchievement}%`;

    // 카테고리별 차트
    displayCategoryChart(stats.categoryData);

    // 달성률 추이 차트
    displayAchievementChart(stats.achievementTrend);
}

// 카테고리별 파이 차트
function displayCategoryChart(categoryData) {
    const ctx = elements.categoryChart.getContext('2d');

    // 기존 차트 파괴
    if (window.categoryChartInstance) {
        window.categoryChartInstance.destroy();
    }

    const labels = Object.keys(categoryData).map(key => `${categoryEmojis[key]} ${categoryNames[key]}`);
    const data = Object.values(categoryData).map(seconds => Math.round(seconds / 60)); // 분 단위

    if (data.length === 0 || data.every(v => v === 0)) {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#9FA8DA';
        ctx.textAlign = 'center';
        ctx.fillText('데이터가 없습니다', elements.categoryChart.width / 2, elements.categoryChart.height / 2);
        return;
    }

    window.categoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [
                    '#4A90E2',
                    '#50C9C3',
                    '#6BCF7F',
                    '#FFD700',
                    '#9B59B6',
                    '#E57373'
                ],
                borderColor: '#1E1E1E',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#E8EAF6'
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `${context.label}: ${context.parsed}분`;
                        }
                    }
                }
            }
        }
    });
}

// 달성률 추이 라인 차트
function displayAchievementChart(achievementTrend) {
    const ctx = elements.achievementChart.getContext('2d');

    // 기존 차트 파괴
    if (window.achievementChartInstance) {
        window.achievementChartInstance.destroy();
    }

    const labels = achievementTrend.map(item => item.date);
    const data = achievementTrend.map(item => item.achievement);

    if (data.length === 0 || data.every(v => v === 0)) {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = '#9FA8DA';
        ctx.textAlign = 'center';
        ctx.fillText('데이터가 없습니다', elements.achievementChart.width / 2, elements.achievementChart.height / 2);
        return;
    }

    window.achievementChartInstance = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: '평균 달성률 (%)',
                data: data,
                borderColor: '#4A90E2',
                backgroundColor: 'rgba(74, 144, 226, 0.1)',
                tension: 0.4,
                fill: true
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            scales: {
                y: {
                    beginAtZero: true,
                    max: 100,
                    ticks: {
                        color: '#E8EAF6',
                        callback: function(value) {
                            return value + '%';
                        }
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                },
                x: {
                    ticks: {
                        color: '#E8EAF6'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    }
                }
            },
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return `달성률: ${context.parsed.y}%`;
                        }
                    }
                }
            }
        }
    });
}

// 알림음 설정
function setupAlarmSound() {
    // Web Audio API를 사용한 간단한 알림음 생성
    const audioContext = new (window.AudioContext || window.webkitAudioContext)();

    window.playAlarmTone = function() {
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);

        oscillator.frequency.value = 800;
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);

        // 두 번째 톤
        setTimeout(() => {
            const oscillator2 = audioContext.createOscillator();
            const gainNode2 = audioContext.createGain();

            oscillator2.connect(gainNode2);
            gainNode2.connect(audioContext.destination);

            oscillator2.frequency.value = 1000;
            oscillator2.type = 'sine';

            gainNode2.gain.setValueAtTime(0.3, audioContext.currentTime);
            gainNode2.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);

            oscillator2.start(audioContext.currentTime);
            oscillator2.stop(audioContext.currentTime + 0.5);
        }, 200);
    };
}

// 알림음 재생
function playAlarmSound() {
    if (window.playAlarmTone) {
        window.playAlarmTone();
    }
}

// HTML 이스케이프
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Service Worker 등록
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('/sw.js')
            .then((registration) => {
                console.log('Service Worker 등록 성공:', registration.scope);
            })
            .catch((error) => {
                console.log('Service Worker 등록 실패:', error);
            });
    });
}

// 페이지 가시성 변경 시 Wake Lock 재요청
document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'visible' && appState.isRunning) {
        await requestWakeLock();
    }
});

// 앱 시작
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initApp);
} else {
    initApp();
}
