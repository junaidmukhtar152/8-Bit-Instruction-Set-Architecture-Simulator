// ═══════════ MAIN APPLICATION ═══════════
(function () {
    'use strict';
    const cpu = new CPU();
    const assembler = new Assembler();
    let machineCode = [];
    let sourceMap = [];
    let memFormat = 'hex';
    let running = false;
    let runInterval = null;
    let speed = 5;

    // ── SAMPLE PROGRAMS ──
    const samples = [
        { name: 'Addition', desc: 'Add two numbers and output result',
          code: '; Add 15 + 27\nMOV A, 0Fh\nMOV B, 1Bh\nADD A, B\nOUT A\nHLT' },
        { name: 'Countdown', desc: 'Count down from 10 to 0',
          code: '; Countdown from 10\nMOV A, 0Ah\nLOOP:\nOUT A\nDEC A\nJNZ LOOP\nOUT A\nHLT' },
        { name: 'Fibonacci', desc: 'Generate Fibonacci numbers',
          code: '; Fibonacci sequence\nMOV A, 00h\nMOV B, 01h\nMOV C, 08h  ; count\nFIB:\nOUT A\nMOV D, A\nADD A, B\nMOV B, D\nDEC C\nJNZ FIB\nHLT' },
        { name: 'Multiply', desc: 'Multiply 5 × 6 via repeated addition',
          code: '; 5 x 6 = 30\nMOV A, 00h  ; result\nMOV B, 05h  ; multiplicand\nMOV C, 06h  ; multiplier\nMUL_LOOP:\nADD A, B\nDEC C\nJNZ MUL_LOOP\nOUT A\nHLT' },
        { name: 'Bitwise Ops', desc: 'Demonstrate AND, OR, XOR, NOT',
          code: '; Bitwise demo\nMOV A, AAh\nMOV B, 55h\nAND A, B\nOUT A      ; 00\nMOV A, AAh\nOR A, B\nOUT A      ; FF\nMOV A, AAh\nXOR A, B\nOUT A      ; FF\nMOV A, 0Fh\nNOT A\nOUT A      ; F0\nHLT' },
        { name: 'Stack Demo', desc: 'Push/pop and subroutine call',
          code: '; Stack operations\nMOV A, 42h\nPUSH A\nMOV A, 00h\nPOP A\nOUT A      ; 42\nCALL MYFUNC\nHLT\nMYFUNC:\nMOV A, FFh\nOUT A\nRET' },
        { name: 'Memory Store/Load', desc: 'Write and read memory',
          code: '; Memory demo\nMOV A, 7Bh\nSTORE [80h], A\nMOV A, 00h\nLOAD A, [80h]\nOUT A      ; 7B\nHLT' },
        { name: 'Shift Operations', desc: 'Shift left and right',
          code: '; Shift demo\nMOV A, 01h\nSHL A       ; 02\nOUT A\nSHL A       ; 04\nOUT A\nSHL A       ; 08\nOUT A\nMOV A, 80h\nSHR A       ; 40\nOUT A\nSHR A       ; 20\nOUT A\nHLT' },
    ];

    // ── INITIALIZATION ──
    function init() {
        applyStoredTheme();
        UI.buildISAReference();
        UI.buildMemoryGrid(cpu.memory, memFormat, cpu.PC);
        UI.updateLineNumbers('');
        bindEvents();
        buildSampleModal();
        UI.log('Simulator ready. Write assembly or load a sample program.', 'info');
    }

    // ── EVENT BINDINGS ──
    function bindEvents() {
        const editor = document.getElementById('codeEditor');
        editor.addEventListener('input', () => {
            UI.updateLineNumbers(editor.value);
            document.getElementById('editorStatus').textContent = 'Modified';
        });
        editor.addEventListener('scroll', () => {
            document.getElementById('lineNumbers').scrollTop = editor.scrollTop;
        });
        editor.addEventListener('keydown', e => {
            if (e.key === 'Tab') {
                e.preventDefault();
                const s = editor.selectionStart;
                editor.value = editor.value.substring(0, s) + '    ' + editor.value.substring(editor.selectionEnd);
                editor.selectionStart = editor.selectionEnd = s + 4;
            }
        });

        document.getElementById('btnAssemble').addEventListener('click', doAssemble);
        document.getElementById('btnRun').addEventListener('click', doRun);
        document.getElementById('btnStep').addEventListener('click', doStep);
        document.getElementById('btnPause').addEventListener('click', doPause);
        document.getElementById('btnReset').addEventListener('click', doReset);
        document.getElementById('btnClearEditor').addEventListener('click', () => {
            document.getElementById('codeEditor').value = '';
            UI.updateLineNumbers('');
            document.getElementById('editorStatus').textContent = 'Ready';
        });
        document.getElementById('btnClearOutput').addEventListener('click', () => {
            document.getElementById('outputConsole').innerHTML = '';
        });
        document.getElementById('btnLoadSample').addEventListener('click', () => {
            document.getElementById('sampleModal').classList.add('active');
        });
        document.getElementById('btnCloseSampleModal').addEventListener('click', () => {
            document.getElementById('sampleModal').classList.remove('active');
        });
        document.getElementById('sampleModal').addEventListener('click', e => {
            if (e.target.id === 'sampleModal') e.target.classList.remove('active');
        });

        document.getElementById('speedSlider').addEventListener('input', e => {
            speed = parseInt(e.target.value);
            document.getElementById('speedValue').textContent = speed;
            if (running) { clearInterval(runInterval); startRunLoop(); }
        });

        // Memory format toggle
        document.querySelectorAll('.mem-fmt-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.mem-fmt-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                memFormat = btn.dataset.format;
                UI.buildMemoryGrid(cpu.memory, memFormat, cpu.PC);
            });
        });

        // Memory address search
        document.getElementById('btnMemGo').addEventListener('click', () => {
            const v = document.getElementById('memorySearch').value.trim();
            const addr = parseInt(v, 16);
            if (!isNaN(addr) && addr >= 0 && addr < 256) {
                const row = Math.floor(addr / 16);
                const rows = document.querySelectorAll('.memory-row');
                if (rows[row]) rows[row].scrollIntoView({ behavior: 'smooth', block: 'center' });
                // Highlight the cell
                const cell = document.querySelector(`.mem-cell[data-addr="${addr}"]`);
                if (cell) { cell.classList.add('highlight'); setTimeout(() => cell.classList.remove('highlight'), 1500); }
            }
        });

        // Tabs
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById('content' + capitalize(btn.dataset.tab)).classList.add('active');
            });
        });

        // Theme toggle
        document.getElementById('themeToggle').addEventListener('click', toggleTheme);
    }

    function capitalize(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

    // ── ASSEMBLE ──
    function doAssemble() {
        const source = document.getElementById('codeEditor').value;
        if (!source.trim()) { UI.toast('Editor is empty', 'error'); return; }

        const result = assembler.assemble(source);
        if (result.errors.length > 0) {
            result.errors.forEach(e => UI.log(`Line ${e.line}: ${e.msg}`, 'error'));
            UI.toast(`Assembly failed: ${result.errors.length} error(s)`, 'error');
            document.getElementById('editorStatus').textContent = 'Errors';
            return;
        }

        machineCode = result.machineCode;
        sourceMap = result.sourceMap;
        cpu.loadProgram(machineCode);
        refreshUI();

        UI.log(`Assembled ${machineCode.length} bytes successfully.`, 'success');
        if (Object.keys(result.labels).length > 0) {
            UI.log(`Labels: ${Object.entries(result.labels).map(([k,v]) => `${k}=0x${UI.hex(v)}`).join(', ')}`, 'info');
        }
        UI.log(`Machine code: ${machineCode.map(b => UI.hex(b)).join(' ')}`, 'info');
        UI.toast('Assembly successful!', 'success');
        document.getElementById('editorStatus').textContent = 'Assembled';
    }

    // ── STEP ──
    function doStep() {
        if (cpu.halted) { UI.toast('CPU is halted. Reset to continue.', 'error'); return; }
        if (machineCode.length === 0) { UI.toast('No program loaded. Assemble first.', 'error'); return; }

        // Animate phases
        UI.updateCyclePhase('fetch');
        setTimeout(() => {
            UI.updateCyclePhase('decode');
            setTimeout(() => {
                UI.updateCyclePhase('execute');
                const instr = cpu.step();
                if (instr) {
                    processInstruction(instr);
                }
                refreshUI();
                if (cpu.halted) {
                    UI.log('CPU halted.', 'warn');
                    UI.toast('Program execution complete', 'info');
                    doPause();
                }
                setTimeout(() => UI.updateCyclePhase('idle'), 200);
            }, 100);
        }, 100);
    }

    function processInstruction(instr) {
        // ALU visualization
        if (instr.result && instr.result.aluOp) {
            UI.updateALU(instr.result.aluOp, instr.result.in1, instr.result.in2, instr.result.out);
        }
        // Handle output
        while (cpu.outputBuffer.length > 0) {
            const val = cpu.outputBuffer.shift();
            UI.log(`OUTPUT: 0x${UI.hex(val)} (${val})`, 'success');
        }
    }

    // ── RUN / PAUSE / RESET ──
    function doRun() {
        if (cpu.halted) { UI.toast('CPU is halted. Reset to continue.', 'error'); return; }
        if (machineCode.length === 0) { UI.toast('No program loaded.', 'error'); return; }
        running = true;
        UI.setRunningState(true);
        document.getElementById('btnRun').disabled = true;
        document.getElementById('btnPause').disabled = false;
        UI.log('Running...', 'info');
        startRunLoop();
    }

    function startRunLoop() {
        const delay = Math.max(50, 550 - speed * 50);
        runInterval = setInterval(() => {
            if (cpu.halted || !running) { doPause(); return; }
            UI.playCycleBurst();
            const instr = cpu.step();
            if (instr) processInstruction(instr);
            refreshUI();
            if (cpu.halted) {
                UI.log('CPU halted.', 'warn');
                UI.toast('Program complete', 'info');
                doPause();
            }
        }, delay);
    }

    function doPause() {
        running = false;
        UI.setRunningState(false);
        clearInterval(runInterval);
        document.getElementById('btnRun').disabled = false;
        document.getElementById('btnPause').disabled = true;
    }

    function doReset() {
        doPause();
        cpu.loadProgram(machineCode);
        refreshUI();
        UI.updateALU('—', 0, 0, 0);
        UI.updateCyclePhase('idle');
        UI.updateInstruction(null);
        document.getElementById('clockCount').textContent = '0';
        UI.log('CPU reset.', 'info');
        UI.toast('CPU reset', 'info');
    }

    // ── REFRESH ALL UI ──
    function refreshUI() {
        const s = cpu.getState();
        UI.updateRegister('A', s.registers.A);
        UI.updateRegister('B', s.registers.B);
        UI.updateRegister('C', s.registers.C);
        UI.updateRegister('D', s.registers.D);
        UI.updateSpecialReg('PC', s.PC);
        UI.updateSpecialReg('SP', s.SP);
        UI.updateSpecialReg('IR', s.IR);
        UI.updateSpecialReg('MAR', s.MAR);
        UI.updateFlags(s.flags);
        UI.updateBus(s.dataBus, s.addressBus);
        document.getElementById('clockCount').textContent = s.clockCycles;

        if (s.lastInstruction) {
            UI.updateInstruction({
                addr: s.lastInstruction.addr,
                IR: s.IR,
                desc: s.lastInstruction.desc,
                name: s.lastInstruction.name,
            });
        }

        UI.buildMemoryGrid(cpu.memory, memFormat, s.PC);
        UI.updateStack(cpu.memory, s.SP);
    }

    // ── SAMPLE MODAL ──
    function buildSampleModal() {
        const list = document.getElementById('sampleList');
        samples.forEach(s => {
            const card = document.createElement('div');
            card.className = 'sample-card';
            card.innerHTML = `<h3>${s.name}</h3><p>${s.desc}</p>`;
            card.addEventListener('click', () => {
                document.getElementById('codeEditor').value = s.code;
                UI.updateLineNumbers(s.code);
                document.getElementById('sampleModal').classList.remove('active');
                document.getElementById('editorStatus').textContent = 'Loaded';
                UI.toast(`Loaded: ${s.name}`, 'success');
            });
            list.appendChild(card);
        });
    }

    // ── THEME ──
    function applyStoredTheme() {
        const savedTheme = localStorage.getItem('isa-theme');
        document.body.classList.toggle('light-theme', savedTheme === 'light');
    }

    function toggleTheme() {
        document.body.classList.toggle('light-theme');
        localStorage.setItem('isa-theme', document.body.classList.contains('light-theme') ? 'light' : 'dark');
    }

    // ── BOOT ──
    document.addEventListener('DOMContentLoaded', init);
})();
