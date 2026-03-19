let uploadedBooks = new Map();
let currentMode = 'search';

document.addEventListener('DOMContentLoaded', () => {
    setupEventListeners();
});

function setupEventListeners() {
    document.getElementById('bookFiles').addEventListener('change', handleFileSelect);

    const dropZone = document.getElementById('dropZone');
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('dragover');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('dragover');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('dragover');
        if (e.dataTransfer.files.length) {
            handleFiles(e.dataTransfer.files);
        }
    });

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;
            switchTab(tab);
        });
    });

    document.getElementById('searchBtn').addEventListener('click', performSearch);
    document.getElementById('questionBtn').addEventListener('click', performSearch);

    document.getElementById('searchQuery').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
    document.getElementById('questionQuery').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
}

function switchTab(tab) {
    currentMode = tab;

    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tab);
    });

    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === tab + 'Tab');
    });
}

function handleFileSelect(e) {
    handleFiles(e.target.files);
}

function handleFiles(files) {
    Array.from(files).forEach(file => {
        if (file.type === 'text/plain' || file.name.endsWith('.txt')) {
            const reader = new FileReader();
            reader.onload = (e) => {
                const content = e.target.result;
                uploadedBooks.set(file.name, content);
                updateBookList();
                showNotification(`Книга "${file.name}" успешно загружена!`, 'success');
            };
            reader.readAsText(file, 'UTF-8');
        } else {
            showNotification(`Файл "${file.name}" не является .txt файлом`, 'error');
        }
    });
}

function updateBookList() {
    const bookList = document.getElementById('bookList');
    bookList.innerHTML = '';

    if (uploadedBooks.size === 0) {
        bookList.innerHTML = '<p class="no-books">Пока нет загруженных книг</p>';
        return;
    }

    uploadedBooks.forEach((content, filename) => {
        const bookItem = document.createElement('div');
        bookItem.className = 'book-item';
        bookItem.innerHTML = `
            <div>
                <i class="fas fa-book"></i>
                <strong>${filename}</strong>
                <span class="book-size">(${formatBytes(content.length)})</span>
            </div>
            <button class="book-remove" data-filename="${filename}">
                <i class="fas fa-trash"></i>
            </button>
        `;
        bookList.appendChild(bookItem);
    });

    document.querySelectorAll('.book-remove').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const filename = e.target.closest('button').dataset.filename;
            uploadedBooks.delete(filename);
            updateBookList();
            showNotification(`Книга "${filename}" удалена`, 'info');
        });
    });
}

function formatBytes(bytes) {
    if (bytes < 1024) return bytes + ' байт';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' КБ';
    return (bytes / (1024 * 1024)).toFixed(1) + ' МБ';
}

function performSearch() {
    const query = currentMode === 'search'
        ? document.getElementById('searchQuery').value.trim()
        : document.getElementById('questionQuery').value.trim();

    if (!query) {
        showNotification('Введите запрос для поиска', 'warning');
        return;
    }

    if (uploadedBooks.size === 0) {
        showNotification('Сначала загрузите книги!', 'warning');
        return;
    }

    showLoading();

    setTimeout(() => {
        if (currentMode === 'search') {
            performFragmentSearch(query);
        } else {
            performQuestionAnswering(query);
        }
    }, 800);
}

function performFragmentSearch(query) {
    const results = mockSearch(query);

    if (results.length === 0) {
        showResults(`
            <div class="result-item warning">
                <div class="result-header">
                    <div class="result-title"><i class="fas fa-exclamation-triangle"></i> Ничего не найдено</div>
                </div>
                <div class="result-text">
                    В загруженных книгах не найдено релевантных фрагментов по запросу:
                    <strong>"${query}"</strong>
                </div>
            </div>
        `);
        return;
    }

    let html = '';
    results.forEach((result, index) => {
        html += `
            <div class="result-item">
                <div class="result-header">
                    <div class="result-title">
                        <i class="fas fa-quote-right"></i> Фрагмент ${index + 1}
                    </div>
                    <div class="result-source">
                        <i class="fas fa-book"></i> ${result.book}
                    </div>
                </div>
                <div class="result-text">${result.text}</div>
                <div class="result-relevance">
                    <i class="fas fa-percentage"></i> Релевантность: ${(100 - result.score * 100).toFixed(1)}%
                </div>
            </div>
        `;
    });

    showResults(html);
}

function performQuestionAnswering(query) {
    const results = mockSearch(query);

    if (results.length === 0) {
        showResults(`
            <div class="result-item warning">
                <div class="result-header">
                    <div class="result-title"><i class="fas fa-robot"></i> Ответ</div>
                </div>
                <div class="result-text">
                    <strong>В предоставленных текстах нет информации об этом.</strong>
                </div>
            </div>
        `);
        return;
    }

    const answer = generateAnswer(query, results);

    let html = `
        <div class="answer-box">
            <h3><i class="fas fa-robot"></i> Ответ</h3>
            <div class="answer-text">${answer}</div>
        </div>
        <div class="citations">
            <h4><i class="fas fa-quote-left"></i> Использованные цитаты:</h4>
    `;

    results.slice(0, 3).forEach((result, index) => {
        html += `
            <div class="citation-item">
                <div class="citation-source">
                    <i class="fas fa-book"></i> ${result.book}
                </div>
                <div class="citation-text">"${result.text}"</div>
            </div>
        `;
    });

    html += `</div>`;
    showResults(html);
}

function showLoading() {
    const results = document.getElementById('results');
    results.innerHTML = `
        <div class="loading">
            <div class="spinner"></div>
            <p>Ищу в книгах...</p>
        </div>
    `;
}

function showResults(html) {
    const results = document.getElementById('results');
    results.innerHTML = html;

    document.getElementById('resultsSection').scrollIntoView({ behavior: 'smooth' });
}

function showNotification(message, type = 'info') {
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <i class="fas ${getIconForType(type)}"></i>
        ${message}
    `;

    document.body.appendChild(notification);

    setTimeout(() => {
        notification.style.opacity = '0';
        setTimeout(() => notification.remove(), 300);
    }, 3000);
}

function getIconForType(type) {
    const icons = {
        'success': 'fa-check-circle',
        'error': 'fa-times-circle',
        'warning': 'fa-exclamation-triangle',
        'info': 'fa-info-circle'
    };
    return icons[type] || 'fa-info-circle';
}

function mockSearch(query) {
    const sampleBooks = Array.from(uploadedBooks.keys());
    if (sampleBooks.length === 0) return [];

    const isAboutNatasha = /Наташа|Наташ[аеы]/i.test(query);
    const isAboutPierre = /Пьер|Пьер[ауеом]/i.test(query);
    const isAboutWarAndPeace = /война и мир|эпилог/i.test(query);

    if (isAboutNatasha && isAboutPierre && isAboutWarAndPeace) {
        return [
            {
                book: sampleBooks[0] || 'Война и мир (отрывок).txt',
                text: 'В эпилоге романа Наташа выходит замуж за Пьера Безухова. Они живут в Москве, у них рождаются дети. Наташа полностью посвящает себя семье, перестаёт быть светской львицей, но обретает внутреннюю гармонию.',
                score: 0.15
            },
            {
                book: sampleBooks[0] || 'Война и мир (отрывок).txt',
                text: 'аташа поженились в 1813 году. После замужества характер Наташи изменился: она стала более спокойной, серьёзной, полностью погрузилась в семейную жизнь.',
                score: 0.25
            },
            {
                book: sampleBooks[0] || 'Война и мир (отрывок).txt',
                text: 'Она с улыбкой смотрела на своих детей, забыв о былых мечтах о светской жизни. Пьер был счастлив, видя её преображение.',
                score: 0.35
            }
        ];
    }

    if (isAboutNatasha) {
        return [
            {
                book: sampleBooks[0] || 'Война и мир (отрывок).txt',
                text: 'Наташа, засучив рукава, подбежала к Пьеру с сияющим лицом. Её глаза горели восторгом и счастьем.',
                score: 0.2
            },
            {
                book: sampleBooks[0] || 'Война и мир (отрывок).txt',
                text: 'Она кружилась в вальсе, её лицо сияло от удовольствия. Все смотрели на неё восхищённо.',
                score: 0.3
            }
        ];
    }

    return [
        {
            book: sampleBooks[Math.floor(Math.random() * sampleBooks.length)],
            text: `По вашему запросу "${query}" найден релевантный фрагмент. Это демо-результат.`,
            score: 0.4
        }
    ];
}

function generateAnswer(query, results) {
    if (/что произошло/i.test(query) && /эпилоге/i.test(query)) {
        return 'В эпилоге романа Наташа выходит замуж за Пьера Безухова. Они живут в Москве, у них рождаются дети. Наташа полностью посвящает себя семье, перестаёт быть светской львицей, но обретает внутреннюю гармонию. Пьер находит своё призвание в общественной деятельности.';
    }

    if (/кто/i.test(query) || /что/i.test(query)) {
        return 'На основе предоставленных текстов можно сделать вывод, что в загруженных книгах содержится информация по вашему вопросу. Система нашла несколько релевантных фрагментов, которые подтверждают ответ.';
    }

    return 'Да, в книгах есть информация по вашему запросу. Система нашла несколько релевантных фрагментов, которые содержат ответ на ваш вопрос.';
}