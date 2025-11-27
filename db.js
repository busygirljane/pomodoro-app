// IndexedDB 관리 모듈
const DB_NAME = 'PomodoroDB';
const DB_VERSION = 1;
const STORE_NAME = 'pomodoros';

class PomodoroDatabase {
    constructor() {
        this.db = null;
    }

    // 데이터베이스 초기화
    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = () => {
                reject('데이터베이스를 열 수 없습니다.');
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve();
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // Object Store가 없으면 생성
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const objectStore = db.createObjectStore(STORE_NAME, { keyPath: 'id' });

                    // 인덱스 생성
                    objectStore.createIndex('completedAt', 'completedAt', { unique: false });
                    objectStore.createIndex('category', 'category', { unique: false });
                    objectStore.createIndex('achievement', 'achievement', { unique: false });
                }
            };
        });
    }

    // 뽀모도로 기록 추가
    async addPomodoro(pomodoroData) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);

            const pomodoro = {
                id: Date.now(),
                goal: pomodoroData.goal,
                category: pomodoroData.category,
                duration: pomodoroData.duration, // 초 단위
                completedAt: Date.now(),
                achievement: pomodoroData.achievement,
                memo: pomodoroData.memo || '',
                interrupted: pomodoroData.interrupted || false // 중단 여부
            };

            const request = objectStore.add(pomodoro);

            request.onsuccess = () => {
                resolve(pomodoro);
            };

            request.onerror = () => {
                reject('데이터 추가에 실패했습니다.');
            };
        });
    }

    // 모든 뽀모도로 기록 가져오기
    async getAllPomodoros() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.getAll();

            request.onsuccess = () => {
                // 최신순으로 정렬
                const pomodoros = request.result.sort((a, b) => b.completedAt - a.completedAt);
                resolve(pomodoros);
            };

            request.onerror = () => {
                reject('데이터를 가져올 수 없습니다.');
            };
        });
    }

    // 특정 기간의 뽀모도로 기록 가져오기
    async getPomodorosByDateRange(startDate, endDate) {
        const allPomodoros = await this.getAllPomodoros();
        return allPomodoros.filter(p =>
            p.completedAt >= startDate && p.completedAt <= endDate
        );
    }

    // 카테고리별 필터링
    async getPomodorosByCategory(category) {
        if (category === 'all') {
            return this.getAllPomodoros();
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const objectStore = transaction.objectStore(STORE_NAME);
            const index = objectStore.index('category');
            const request = index.getAll(category);

            request.onsuccess = () => {
                const pomodoros = request.result.sort((a, b) => b.completedAt - a.completedAt);
                resolve(pomodoros);
            };

            request.onerror = () => {
                reject('데이터를 가져올 수 없습니다.');
            };
        });
    }

    // 특정 뽀모도로 기록 삭제
    async deletePomodoro(id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const objectStore = transaction.objectStore(STORE_NAME);
            const request = objectStore.delete(id);

            request.onsuccess = () => {
                resolve();
            };

            request.onerror = () => {
                reject('데이터 삭제에 실패했습니다.');
            };
        });
    }

    // 통계 데이터 계산
    async getStatistics(period = 'day') {
        const now = new Date();
        let startDate;

        // 기간 설정
        switch(period) {
            case 'day':
                startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
                break;
            case 'week':
                const weekStart = new Date(now);
                weekStart.setDate(now.getDate() - now.getDay());
                startDate = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()).getTime();
                break;
            case 'month':
                startDate = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
                break;
            default:
                startDate = 0;
        }

        const endDate = now.getTime();
        const pomodoros = await this.getPomodorosByDateRange(startDate, endDate);

        // 통계 계산
        const totalPomodoros = pomodoros.length;
        const totalTime = pomodoros.reduce((sum, p) => sum + p.duration, 0);
        const avgAchievement = totalPomodoros > 0
            ? Math.round(pomodoros.reduce((sum, p) => sum + p.achievement, 0) / totalPomodoros)
            : 0;

        // 카테고리별 시간 분배
        const categoryData = {};
        pomodoros.forEach(p => {
            if (!categoryData[p.category]) {
                categoryData[p.category] = 0;
            }
            categoryData[p.category] += p.duration;
        });

        // 날짜별 달성률 (최근 7일)
        const achievementTrend = [];
        for (let i = 6; i >= 0; i--) {
            const date = new Date(now);
            date.setDate(date.getDate() - i);
            const dayStart = new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
            const dayEnd = dayStart + 86400000; // 24시간

            const dayPomodoros = pomodoros.filter(p =>
                p.completedAt >= dayStart && p.completedAt < dayEnd
            );

            const dayAvg = dayPomodoros.length > 0
                ? Math.round(dayPomodoros.reduce((sum, p) => sum + p.achievement, 0) / dayPomodoros.length)
                : 0;

            achievementTrend.push({
                date: `${date.getMonth() + 1}/${date.getDate()}`,
                achievement: dayAvg,
                count: dayPomodoros.length
            });
        }

        return {
            totalPomodoros,
            totalTime, // 초 단위
            avgAchievement,
            categoryData,
            achievementTrend,
            pomodoros
        };
    }
}

// 전역 데이터베이스 인스턴스
const pomodoroDb = new PomodoroDatabase();
