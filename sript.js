document.addEventListener('DOMContentLoaded', () => {
    const screens = {
        home: document.getElementById('home-screen'),
        setup: document.getElementById('setup-screen'),
        editor: document.getElementById('editor-screen'),
        finish: document.getElementById('finish-screen')
    };

    const btnStart = document.getElementById('start-btn');
    const btnConfirmSubject = document.getElementById('confirm-subject-btn');
    const btnAddMenu = document.getElementById('add-menu-btn');
    const btnFinish = document.getElementById('finish-exam-btn');
    const btnEditMore = document.getElementById('edit-more-btn');
    const btnVerify = document.getElementById('verify-exam-btn');
    const dropdownContent = document.getElementById('dropdown-content');
    const questionsContainer = document.getElementById('questions-container');
    const displaySubject = document.getElementById('display-subject');

    let examData = {
        subject: '',
        questions: []
    };

    const MIC_SVG = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
        </svg>
    `;

    // Screen Navigation
    const showScreen = (screenName) => {
        const current = document.querySelector('.screen.active');
        if (current) {
            current.style.opacity = '0';
            current.style.transform = 'translateY(-10px)';
            setTimeout(() => {
                current.classList.remove('active');
                current.style.opacity = '';
                current.style.transform = '';
                screens[screenName].classList.add('active');
            }, 300);
        } else {
            screens[screenName].classList.add('active');
        }
    };

    btnStart.addEventListener('click', () => showScreen('setup'));
    btnFinish.addEventListener('click', () => showScreen('finish'));
    btnEditMore.addEventListener('click', () => showScreen('editor'));

    btnConfirmSubject.addEventListener('click', () => {
        const input = document.getElementById('subject-input');
        const sub = input.value;
        if (sub.trim() === "") {
            input.classList.add('shake');
            setTimeout(() => input.classList.remove('shake'), 400);
            return;
        }
        examData.subject = sub;
        displaySubject.innerText = sub;
        showScreen('editor');
    });

    // Dropdown Logic
    btnAddMenu.addEventListener('click', (e) => {
        e.stopPropagation();
        dropdownContent.classList.toggle('show');
    });

    window.onclick = () => dropdownContent.classList.remove('show');

    // Question Factory
    dropdownContent.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const type = e.target.getAttribute('data-type');
            addQuestionTemplate(type);
            dropdownContent.classList.remove('show');
        });
    });

    const getOrCreateCategory = (type) => {
        let cat = document.getElementById(`cat-${type}`);
        if (!cat) {
            cat = document.createElement('div');
            cat.id = `cat-${type}`;
            cat.className = 'category-section';
            
            const titles = { mcq: 'Section A: Multiple Choice', short: 'Section B: Short Questions', long: 'Section C: Long Questions' };
            
            cat.innerHTML = `
                <div class="category-header">
                    <div style="width: 8px; height: 8px; background: var(--secondary); border-radius: 50%;"></div>
                    ${titles[type]}
                </div>
                <div class="category-items"></div>
            `;
            questionsContainer.appendChild(cat);
        }
        return cat.querySelector('.category-items');
    };

    window.addQuestionTemplate = function(type) {
        const categoryContainer = getOrCreateCategory(type);
        const qId = Date.now();
        const card = document.createElement('div');
        card.className = 'q-card';
        card.id = `q-${qId}`;
        card.dataset.type = type;

        let html = '';

        if (type === 'mcq') {
            html = `
                <div class="q-header">
                    <div><span class="q-number"></span> Question</div>
                    <button class="remove-btn" onclick="removeQuestion('${qId}')">Remove</button>
                </div>
                <input type="number" placeholder="Marks" style="width: 80px; margin-bottom: 10px;">
                <div class="input-with-mic">
                    <button class="mic-btn" onclick="startVoiceInput(this)">${MIC_SVG}</button>
                    <input type="text" placeholder="Type your question here...">
                </div>
                <div class="mcq-options">
                    ${[1, 2, 3, 4].map(i => `
                        <div class="mcq-option">
                            <input type="radio" name="correct-${qId}">
                            <div class="input-with-mic">
                                <button class="mic-btn" onclick="startVoiceInput(this)">${MIC_SVG}</button>
                                <input type="text" placeholder="Option ${i}">
                            </div>
                        </div>
                    `).join('')}
                </div>
                <button class="action-btn" onclick="addQuestionTemplate('mcq')">+ Add Next MCQ</button>
            `;
        } else {
            const title = type === 'short' ? 'Short Question' : 'Long Question';
            html = `
                <div class="q-header">
                    <div><span class="q-number"></span> Question</div>
                    <button class="remove-btn" onclick="removeQuestion('${qId}')">Remove</button>
                </div>
                <input type="number" placeholder="Marks" style="width: 80px; margin-bottom: 10px;">
                <div class="question-fields">
                    <div class="input-with-mic">
                        <button class="mic-btn" onclick="startVoiceInput(this)">${MIC_SVG}</button>
                        <textarea placeholder="Type your question here..." rows="2"></textarea>
                    </div>
                </div>
                <div class="choices-container"></div>
                <button class="action-btn" onclick="addChoice('${qId}')">+ Add Choice (OR)</button>
                <button class="action-btn" style="background: var(--primary); color: white;" onclick="addQuestionTemplate('${type}')">+ Add Next ${type === 'short' ? 'Short' : 'Long'} Q</button>
            `;
        }

        card.innerHTML = html;
        categoryContainer.appendChild(card);
        updateNumbers(type);
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    btnVerify.addEventListener('click', () => {
        const data = collectExamData();
        sendToGmail(data);
        downloadPDF(data);
    });

    function collectExamData() {
        const sections = document.querySelectorAll('.category-section');
        let totalMarks = 0;
        let structuredData = {
            subject: examData.subject,
            sections: []
        };

        sections.forEach(sec => {
            const sectionTitle = sec.querySelector('.category-header').innerText.trim();
            const questions = [];
            sec.querySelectorAll('.q-card').forEach(card => {
                const qNum = card.querySelector('.q-number').innerText;
                const marks = parseInt(card.querySelector('input[type="number"]').value) || 0;
                const questionText = card.querySelector('input[type="text"], textarea').value;
                totalMarks += marks;
                
                let details = { qNum, marks, text: questionText };
                
                // Handle MCQ Options
                if (card.dataset.type === 'mcq') {
                    const options = card.querySelectorAll('.mcq-option input[type="text"]');
                    details.options = Array.from(options).map(opt => opt.value);
                }
                
                // Handle choices (OR)
                const choices = card.querySelectorAll('.choices-container textarea');
                if(choices.length > 0) {
                    details.choices = Array.from(choices).map(c => c.value);
                }

                questions.push(details);
            });
            structuredData.sections.push({ title: sectionTitle, questions });
        });

        structuredData.totalMarks = totalMarks;
        return structuredData;
    }

    function sendToGmail(data) {
        let body = `Subject: ${data.subject}\nTotal Marks: ${data.totalMarks}\n\n`;
        data.sections.forEach(s => {
            body += `--- ${s.title} ---\n`;
            s.questions.forEach(q => {
                body += `${q.qNum} ${q.text} (${q.marks} Marks)\n`;
                if(q.options) {
                    const letters = ['A', 'B', 'C', 'D'];
                    q.options.forEach((opt, i) => body += `   ${letters[i]}) ${opt}\n`);
                }
                if(q.choices) q.choices.forEach(c => body += `   OR: ${c}\n`);
            });
            body += `\n`;
        });

        const subject = encodeURIComponent(data.subject + " Exam Verification");
        const encodedBody = encodeURIComponent(body);
        const recipient = "vicemodstudio123@gmail.com";
        const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

        if (isMobile) {
            // Try to open the native Gmail/Mail app
            window.location.href = `mailto:${recipient}?subject=${subject}&body=${encodedBody}`;
            
            // Fallback: If the user is still on the page after 1.5s, open Gmail web
            setTimeout(() => {
                window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${recipient}&su=${subject}&body=${encodedBody}`, '_blank');
            }, 1500);
        } else {
            window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${recipient}&su=${subject}&body=${encodedBody}`, '_blank');
        }
    }

    function downloadPDF(data) {
        const element = document.createElement('div');
        element.innerHTML = `
            <div style="padding: 40px; color: black; background: white;">
                <div style="text-align: center; border-bottom: 2px solid black; margin-bottom: 20px;">
                    <h1 style="margin: 0;">${data.subject.toUpperCase()} TEST</h1>
                    <p>Total Marks: ${data.totalMarks}</p>
                </div>
                ${data.sections.map(s => `
                    <div style="margin-top: 20px;">
                        <h3 style="text-decoration: underline;">${s.title}</h3>
                        ${s.questions.map(q => `
                            <div style="margin-bottom: 10px;">
                                <div style="display: flex; justify-content: space-between;">
                                    <span><b>${q.qNum}</b> ${q.text}</span>
                                    <span>(${q.marks})</span>
                                </div>
                                ${q.options ? `
                                    <div style="display: grid; grid-template-columns: 1fr 1fr; margin-left: 20px; margin-top: 5px; font-size: 0.9em; row-gap: 5px;">
                                        ${q.options.map((opt, i) => `<span>(${String.fromCharCode(97 + i)}) ${opt}</span>`).join('')}
                                    </div>
                                ` : ''}
                                ${q.choices ? q.choices.map(c => `
                                    <div style="margin-left: 20px; font-style: italic;">OR: ${c}</div>
                                `).join('') : ''}
                            </div>
                        `).join('')}
                    </div>
                `).join('')}
            </div>
        `;

        const opt = {
            margin:       0.5,
            filename:     `${data.subject} Test.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2 },
            jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
        };

        html2pdf().set(opt).from(element).save();
    }

    window.updateNumbers = function(type) {
        const cat = document.getElementById(`cat-${type}`);
        if (!cat) return;
        const numbers = cat.querySelectorAll('.q-number');
        numbers.forEach((span, index) => {
            const prefix = type === 'mcq' ? '1.' : (type === 'short' ? '2.' : '3.');
            span.innerText = `${prefix}${index + 1}`;
        });
    }
});

// Global function for removing questions
function removeQuestion(qId) {
    const card = document.getElementById(`q-${qId}`);
    if (!card) return;
    const type = card.dataset.type;
    
    card.classList.add('removing');
    
    card.addEventListener('animationend', () => {
        card.remove();
        window.updateNumbers(type);
        
        // Clean up empty categories
        const cat = document.getElementById(`cat-${type}`);
        if (cat && cat.querySelector('.category-items').children.length === 0) {
            cat.classList.add('removing');
            cat.addEventListener('animationend', () => cat.remove());
        }
    }, { once: true });
}

// Global function for adding choices (FBISE Style)
function addChoice(qId) {
    const card = document.getElementById(`q-${qId}`);
    const MIC_SVG = `
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/>
            <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z"/>
        </svg>
    `;
    const container = card.querySelector('.choices-container');
    
    const divider = document.createElement('div');
    divider.className = 'or-divider';
    divider.innerText = 'OR';
    
    const choiceField = document.createElement('div');
    choiceField.style.animation = "slideUp 0.4s ease-out";
    divider.style.animation = "fadeIn 0.5s ease-out";

    choiceField.innerHTML = `
        <div class="input-with-mic">
            <button class="mic-btn" onclick="startVoiceInput(this)">${MIC_SVG}</button>
            <textarea placeholder="Type the alternative (choice) question here..." rows="2"></textarea>
        </div>
    `;
    
    container.appendChild(divider);
    container.appendChild(choiceField);

    // Only allow one choice (FBISE style), then hide the button
    card.querySelector('button[onclick^="addChoice"]').style.display = 'none';
}

window.startVoiceInput = function(btn) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
        alert("Your browser does not support Speech Recognition. Please use Chrome or Safari.");
        return;
    }

    const recognition = new SpeechRecognition();
    const inputField = btn.parentElement.querySelector('input, textarea');

    recognition.onstart = () => {
        btn.classList.add('listening');
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        inputField.value = transcript;
        btn.classList.remove('listening');
    };

    recognition.onerror = () => {
        btn.classList.remove('listening');
    };

    recognition.onend = () => {
        btn.classList.remove('listening');
    };

    recognition.start();
}