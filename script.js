import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-app.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, updateProfile } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-auth.js";
import { getFirestore, collection, doc, setDoc, getDoc, deleteDoc, onSnapshot, query, where, getDocs } from "https://www.gstatic.com/firebasejs/10.8.1/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCQ1M_sq7lxtpIsnS4Z17ap5IqcOmUEqSM",
    authDomain: "cadastrosprodutos-d1372.firebaseapp.com",
    projectId: "cadastrosprodutos-d1372",
    storageBucket: "cadastrosprodutos-d1372.firebasestorage.app",
    messagingSenderId: "668654128065",
    appId: "1:668654128065:web:7a6ed74eb53b029cfe3d40",
    measurementId: "G-VJK35XC1W4"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Data Structure
const coreCategories = {
    dadosGerais: { title: "Dados Gerais", icon: "bx-info-circle" },
    dadosComplementares: { title: "Dados Complementares", icon: "bx-list-plus" },
    outros: { title: "Outros", icon: "bx-dots-horizontal-rounded" }
};

const marketplacesInfo = {
    shopee1: { title: "Shopee 1", icon: "bx-store" },
    shopee2: { title: "Shopee 2", icon: "bx-store" },
    ml1: { title: "Mercado Livre 1", icon: "bx-package" },
    ml2: { title: "Mercado Livre 2", icon: "bx-package" },
    magalu1: { title: "Magalu 1", icon: "bx-shopping-bag" },
    magalu2: { title: "Magalu 2", icon: "bx-shopping-bag" },
    amazon: { title: "Amazon", icon: "bxl-amazon" },
    shein: { title: "Shein", icon: "bx-closet" },
    tiktok: { title: "TikTok", icon: "bxl-tiktok" },
    yampi: { title: "Yampi", icon: "bx-cart" }
};

function createMarketplace(tasksTexts) {
    return {
        naoPossivel: false,
        responsavel: "",
        tasks: tasksTexts.map((textObj, i) => {
            if (typeof textObj === 'object' && textObj.isHeader) {
                return { id: 't_' + i, text: textObj.text, isHeader: true };
            }
            return { id: 't_' + i, text: textObj, completed: false };
        })
    };
}

const defaultTasks = {
    core: {
        dadosGerais: [
            { id: 'dg1', text: 'Tipo do Produto', completed: false },
            { id: 'dg2', text: 'Titulo', completed: false },
            { id: 'dg3', text: 'EAN', completed: false },
            { id: 'dg4', text: 'Origem', completed: false },
            { id: 'dg5', text: 'Unidade de Medida', completed: false },
            { id: 'dg6', text: 'SKU', completed: false },
            { id: 'dg7', text: 'Preço de Venda', completed: false },
            { id: 'dg8', text: 'Peso Liq e Bruto', completed: false },
            { id: 'dg9', text: 'Largura', completed: false },
            { id: 'dg10', text: 'Altura', completed: false },
            { id: 'dg11', text: 'Comprimento', completed: false }
        ],
        dadosComplementares: [
            { id: 'dc1', text: 'Categoria', completed: false },
            { id: 'dc2', text: 'Marca', completed: false },
            { id: 'dc3', text: 'Descrição', completed: false },
            { id: 'dc4', text: 'Imagens', completed: false }
        ],
        outros: [
            { id: 'ou1', text: 'Unidade por Caixa', completed: false },
            { id: 'ou2', text: 'Garantia', completed: false },
            { id: 'ou3', text: 'Fornecedor', completed: false }
        ]
    },
    marketplaces: {
        shopee1: createMarketplace(['Canais de Envio', 'Preço', 'Otimização para Produto Qualificado', 'Promoção', 'Sincronização Tiny']),
        shopee2: createMarketplace(['Canais de Envio', 'Preço', 'Otimização para Produto Qualificado', 'Promoção', 'Sincronização Tiny']),
        ml1: createMarketplace(['Clip', { text: 'Clássico', isHeader: true }, 'Preço', 'Promoção', 'Frete', 'Sincronização Tiny', { text: 'Premium', isHeader: true }, 'Preço', 'Promoção', 'Frete', 'Sincronização Tiny']),
        ml2: createMarketplace(['Clip', { text: 'Clássico', isHeader: true }, 'Preço', 'Promoção', 'Frete', 'Sincronização Tiny', { text: 'Premium', isHeader: true }, 'Preço', 'Promoção', 'Frete', 'Sincronização Tiny']),
        magalu1: createMarketplace(['Preço', 'Promoção', 'Sincronização Tiny']),
        magalu2: createMarketplace(['Preço', 'Promoção', 'Sincronização Tiny']),
        amazon: createMarketplace(['Preço', 'Sincronização Tiny']),
        shein: createMarketplace(['Preço', 'Sincronização Tiny']),
        tiktok: createMarketplace(['Preço', 'Promoção', 'Sincronização Tiny']),
        yampi: createMarketplace(['Preço', 'Sincronização Tiny'])
    }
};

let products = [];
let currentProductId = null;
let isLoginMode = true;

// DOM Elements
const loginScreen = document.getElementById('login-screen');
const appContainer = document.querySelector('.app-container');
const btnLogout = document.getElementById('btn-logout');
const btnNewProductHeader = document.getElementById('btn-new-product');
const btnExportProducts = document.getElementById('btn-export-products');

const loginEmailInput = document.getElementById('login-email');
const loginPasswordInput = document.getElementById('login-password');
const btnLoginAction = document.getElementById('btn-login-action');
const loginError = document.getElementById('login-error');
const toggleAuthLink = document.getElementById('toggle-auth-link');
const loginTitle = document.getElementById('login-title');

const viewList = document.getElementById('view-list');
const viewDetails = document.getElementById('view-details');
const productsGrid = document.getElementById('products-grid');
const emptyState = document.getElementById('empty-state');
const searchInput = document.getElementById('search-input');

// Modal Elements
const modalNewProduct = document.getElementById('modal-new-product');
const btnNewProduct = document.getElementById('btn-new-product');
const btnCloseModal = document.getElementById('btn-close-modal');
const btnSaveProduct = document.getElementById('btn-save-product');
const inputNewProductName = document.getElementById('new-product-name');

// Detail View Elements
const btnBack = document.getElementById('btn-back');
const detailProductName = document.getElementById('detail-product-name');
const detailProductStatus = document.getElementById('detail-product-status');
const detailProgressText = document.getElementById('detail-progress-text');
const detailProgressFill = document.getElementById('detail-progress-fill');
const btnDeleteProduct = document.getElementById('btn-delete-product');

const detailProductSku = document.getElementById('detail-product-sku');
const detailProductOlistId = document.getElementById('detail-product-olist-id');
const detailProductTitle100 = document.getElementById('detail-product-title100');
const detailProductTitle60 = document.getElementById('detail-product-title60');
const btnUpdateDetails = document.getElementById('btn-update-details');

const coreChecklistsContainer = document.getElementById('core-checklists');
const marketplacesChecklistsContainer = document.getElementById('marketplaces-checklists');
const marketplacesWrapper = document.getElementById('marketplaces-wrapper');

// ----------------------------------------------------
// AUTHENTICATION LOGIC
// ----------------------------------------------------
let currentUsername = "";

onAuthStateChanged(auth, async (user) => {
    if (user) {
        // Tentar buscar o nome de usuário oficial no Firestore pelo UID
        try {
            const q = query(collection(db, "usernames"), where("uid", "==", user.uid));
            const querySnapshot = await getDocs(q);
            if (!querySnapshot.empty) {
                currentUsername = querySnapshot.docs[0].id;
            } else {
                currentUsername = user.displayName || user.email.split('@')[0];
            }
        } catch(e) {
            currentUsername = user.displayName || user.email.split('@')[0];
        }
        
        // User is logged in
        loginScreen.classList.add('hidden');
        appContainer.style.display = 'block';
        btnLogout.classList.remove('hidden');
        btnNewProductHeader.classList.remove('hidden');
        btnExportProducts.classList.remove('hidden');
        if (btnSettings) btnSettings.classList.remove('hidden');
        
        // Start fetching data from Firestore
        startProductsListener();
    } else {
        // User is logged out
        loginScreen.classList.remove('hidden');
        appContainer.style.display = 'none';
        btnLogout.classList.add('hidden');
        btnNewProductHeader.classList.add('hidden');
        btnExportProducts.classList.add('hidden');
        if (btnSettings) btnSettings.classList.add('hidden');
    }
});

const authModeText = document.getElementById('auth-mode-text');

const groupRegisterUsername = document.getElementById('group-register-username');
const registerUsernameInput = document.getElementById('register-username');

toggleAuthLink.addEventListener('click', () => {
    isLoginMode = !isLoginMode;
    loginForm.reset();
    loginError.classList.add('hidden');
    
    if (isLoginMode) {
        loginTitle.textContent = "Acessar Sistema";
        btnLoginAction.textContent = "Entrar";
        authModeText.textContent = "Não tem uma conta?";
        toggleAuthLink.textContent = "Cadastre-se";
        groupRegisterUsername.classList.add('hidden');
    } else {
        loginTitle.textContent = "Criar Conta";
        btnLoginAction.textContent = "Cadastrar";
        authModeText.textContent = "Já tem uma conta?";
        toggleAuthLink.textContent = "Entrar";
        groupRegisterUsername.classList.remove('hidden');
    }
});

const loginForm = document.getElementById('login-form');

loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    let emailInput = loginEmailInput.value.trim();
    const password = loginPasswordInput.value;
    
    if (!emailInput || !password) {
        loginError.textContent = "Preencha todos os campos obrigatórios.";
        loginError.classList.remove('hidden');
        return;
    }
    
    try {
        loginError.classList.add('hidden');
        btnLoginAction.disabled = true;
        btnLoginAction.textContent = "Aguarde...";
        
        if (isLoginMode) {
            // LOGIN MODE: Only Email and Password
            if (!emailInput.includes('@')) {
                throw new Error("Por favor, digite um endereço de e-mail válido para entrar.");
            }
            await signInWithEmailAndPassword(auth, emailInput, password);
            
        } else {
            // REGISTER MODE
            const usernameInput = registerUsernameInput.value.trim().toLowerCase();
            if (!usernameInput) {
                throw new Error("O nome de usuário é obrigatório no cadastro.");
            }
            
            if (!emailInput.includes('@')) {
                throw new Error("Digite um e-mail válido.");
            }
            
            if (usernameInput.includes('@') || usernameInput.includes(' ')) {
                throw new Error("O nome de usuário não pode conter '@' ou espaços.");
            }
            
            // Check se o username já existe
            const userDoc = await getDoc(doc(db, "usernames", usernameInput));
            if (userDoc.exists()) {
                throw new Error("Esse nome de usuário já está em uso.");
            }
            
            // Create user in Auth
            const userCredential = await createUserWithEmailAndPassword(auth, emailInput, password);
            
            // Set displayName in Auth
            await updateProfile(userCredential.user, { displayName: usernameInput });
            currentUsername = usernameInput;
            
            // Save username mapping
            await setDoc(doc(db, "usernames", usernameInput), { 
                email: emailInput, 
                uid: userCredential.user.uid 
            });
        }
    } catch (error) {
        loginError.textContent = "Erro: " + error.message;
        loginError.classList.remove('hidden');
    } finally {
        btnLoginAction.disabled = false;
        btnLoginAction.textContent = isLoginMode ? "Entrar" : "Cadastrar";
    }
});

btnLogout.addEventListener('click', () => {
    signOut(auth);
});

btnExportProducts.addEventListener('click', () => {
    if (products.length === 0) {
        alert("Nenhum produto cadastrado para exportar.");
        return;
    }
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(products, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", "backup_produtos_" + new Date().toISOString().split('T')[0] + ".json");
    document.body.appendChild(downloadAnchorNode); 
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
});

// ----------------------------------------------------
// FIRESTORE LOGIC
// ----------------------------------------------------
let unsubscribeProducts = null;

function startProductsListener() {
    const productsRef = collection(db, "products");
    
    unsubscribeProducts = onSnapshot(productsRef, (snapshot) => {
        products = [];
        snapshot.forEach((doc) => {
            products.push({ id: doc.id, ...doc.data() });
        });
        
        // Sort by creation date descending
        products.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        renderProducts(searchInput.value);
        
        if (currentProductId) {
            const updatedCurrent = products.find(p => p.id === currentProductId);
            if (updatedCurrent) {
                renderDetailView(updatedCurrent); // re-render if data changed
            }
        }
    });
}

async function saveProductToDB(product) {
    try {
        const docRef = doc(db, "products", product.id);
        await setDoc(docRef, product);
    } catch (e) {
        console.error("Error saving document: ", e);
    }
}

// Check Core Completion
function isCoreCompleted(product) {
    for (const key of Object.keys(product.checklists.core)) {
        for (const task of product.checklists.core[key]) {
            if (!task.completed) return false;
        }
    }
    return true;
}

// Calculate Progress
function calculateProgress(product) {
    let total = 0;
    let completed = 0;
    
    Object.keys(product.checklists.core).forEach(key => {
        product.checklists.core[key].forEach(task => {
            total++;
            if (task.completed) completed++;
        });
    });
    
    Object.keys(product.checklists.marketplaces).forEach(key => {
        const mp = product.checklists.marketplaces[key];
        if (!mp.naoPossivel) {
            mp.tasks.forEach(task => {
                if (!task.isHeader) {
                    total++;
                    if (task.completed) completed++;
                }
            });
        }
    });
    
    if (total === 0) return 0;
    return Math.round((completed / total) * 100);
}

// Render Products List
function renderProducts(filterText = '') {
    productsGrid.innerHTML = '';
    
    const filteredProducts = products.filter(p => 
        p.name.toLowerCase().includes(filterText.toLowerCase())
    );
    
    if (filteredProducts.length === 0) {
        if(products.length === 0) {
            emptyState.classList.remove('hidden');
        } else {
            emptyState.classList.add('hidden');
        }
        return;
    }
    
    emptyState.classList.add('hidden');
    
    filteredProducts.forEach(product => {
        const progress = calculateProgress(product);
        const coreDone = isCoreCompleted(product);
        
        const card = document.createElement('div');
        card.className = 'product-card card-glass';
        card.onclick = () => openProductDetails(product.id);
        
        card.innerHTML = `
            <div class="product-info">
                <h3>${product.name}</h3>
                <div class="product-meta" style="display: flex; justify-content: space-between; align-items: center;">
                    <span>Criado em ${new Date(product.createdAt).toLocaleDateString('pt-BR')}</span>
                    <span id="card-vendas-${product.id}" style="background: rgba(99, 102, 241, 0.1); color: var(--primary-color); padding: 0.15rem 0.5rem; border-radius: 4px; font-size: 0.75rem; font-weight: 600;">
                        <i class='bx bx-cart'></i> ${product.vendas !== undefined ? product.vendas : 0} Vendas
                    </span>
                </div>
            </div>
            <div class="progress-container">
                <div class="progress-header">
                    <span>${coreDone ? 'Marketplaces Desbloqueados' : 'Preenchendo Dados Base'}</span>
                    <span>${progress}%</span>
                </div>
                <div class="progress-bar-bg">
                    <div class="progress-bar-fill" style="width: ${progress}%"></div>
                </div>
            </div>
        `;
        productsGrid.appendChild(card);
        
        // Fetch vendas em segundo plano se tiver olistId ou SKU do produto
        const identifier = product.olistId || product.sku;
        if (identifier && !window[`vendas_fetched_${product.id}`]) {
            window[`vendas_fetched_${product.id}`] = true; // marca pra não buscar de novo nessa sessão
            const spanVendas = document.getElementById(`card-vendas-${product.id}`);
            if (spanVendas) spanVendas.innerHTML = `<i class='bx bx-loader-alt bx-spin'></i> Calculando...`;
            
            fetch(`http://localhost:3000/api/produtos/${encodeURIComponent(identifier)}/vendas`)
                .then(res => res.json())
                .then(data => {
                    const el = document.getElementById(`card-vendas-${product.id}`);
                    if (el) el.innerHTML = `<i class='bx bx-cart'></i> ${data.vendas !== undefined ? data.vendas : 0} Vendas`;
                    
                    // Se mudou a quantidade de vendas, salva silenciosamente no Firebase
                    if (product.vendas !== data.vendas && currentUsername) {
                        product.vendas = data.vendas;
                        const productRef = doc(db, 'products', product.id);
                        setDoc(productRef, { vendas: data.vendas, updatedAt: new Date().toISOString() }, { merge: true }).catch(e => console.error(e));
                    }
                })
                .catch(e => {
                    console.error("Erro ao buscar vendas:", e);
                    const el = document.getElementById(`card-vendas-${product.id}`);
                    if (el) el.innerHTML = `<i class='bx bx-cart'></i> ${product.vendas || 0} Vendas`;
                });
        }
    });
}

// Open Product Details
function openProductDetails(productId) {
    currentProductId = productId;
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    detailProductName.textContent = product.name;
    detailProductSku.value = product.sku || '';
    detailProductOlistId.value = product.olistId || '';
    detailProductTitle100.value = product.title100 || '';
    detailProductTitle60.value = product.title60 || '';
    
    document.getElementById('detail-counter-title100').innerText = `${detailProductTitle100.value.length}/100`;
    document.getElementById('detail-counter-title60').innerText = `${detailProductTitle60.value.length}/60`;
    
    renderDetailView(product);
    
    viewList.classList.remove('active');
    viewDetails.classList.remove('hidden');
    
    setTimeout(() => {
        viewList.classList.add('hidden');
        viewDetails.classList.add('active');
    }, 50);
}

function updateProgressUI(product) {
    const progress = calculateProgress(product);
    detailProgressText.textContent = `${progress}%`;
    detailProgressFill.style.width = `${progress}%`;
    
    if (progress === 100) {
        detailProductStatus.textContent = '100% Concluído';
        detailProductStatus.classList.add('completed');
    } else {
        detailProductStatus.textContent = 'Em andamento';
        detailProductStatus.classList.remove('completed');
    }

    const coreDone = isCoreCompleted(product);
    if (coreDone) {
        marketplacesWrapper.classList.remove('is-locked');
    } else {
        marketplacesWrapper.classList.add('is-locked');
    }
}

// Render the Detail View HTML
function renderDetailView(product) {
    coreChecklistsContainer.innerHTML = '';
    Object.keys(coreCategories).forEach(key => {
        coreChecklistsContainer.appendChild(createChecklistDOM(product, 'core', key, coreCategories[key]));
    });

    marketplacesChecklistsContainer.innerHTML = '';
    Object.keys(marketplacesInfo).forEach(key => {
        marketplacesChecklistsContainer.appendChild(createChecklistDOM(product, 'marketplaces', key, marketplacesInfo[key]));
    });

    updateProgressUI(product);
}

// Create Checklist Card Element
function createChecklistDOM(product, group, categoryKey, categoryInfo) {
    const card = document.createElement('div');
    card.className = 'checklist-card card-glass';
    
    const isMarketplace = group === 'marketplaces';
    let tasks = [];
    let mpObj = null;
    
    if (isMarketplace) {
        mpObj = product.checklists[group][categoryKey];
        tasks = mpObj.tasks;
        if (mpObj.naoPossivel) {
            card.classList.add('disabled-marketplace');
        }
    } else {
        tasks = product.checklists[group][categoryKey];
    }
    
    let tasksHTML = '';
    tasks.forEach(task => {
        if (task.isHeader) {
            tasksHTML += `<li class="task-section-header">${task.text}</li>`;
        } else {
            tasksHTML += `
                <li class="task-item">
                    <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''} data-group="${group}" data-category="${categoryKey}" data-id="${task.id}" ${mpObj && mpObj.naoPossivel ? 'disabled' : ''}>
                    <span class="task-text">${task.text}</span>
                </li>
            `;
        }
    });

    let topControls = '';
    let bottomControls = '';

    if (isMarketplace) {
        topControls = `
            <div class="marketplace-controls">
                <label class="not-applicable-check">
                    <input type="checkbox" class="nao-possivel-cb" ${mpObj.naoPossivel ? 'checked' : ''}>
                    Não é Possível Cadastrar no Marketplace
                </label>
            </div>
        `;
        bottomControls = `
            <div class="marketplace-responsible">
                <span class="responsavel-label">Responsável: <strong class="responsavel-name">${mpObj.responsavel || 'Nenhum'}</strong></span>
                ${mpObj.responsavel && mpObj.responsavel !== currentUsername ? `<button class="btn-assumir">Assumir Responsabilidade</button>` : ''}
            </div>
        `;
    }

    card.innerHTML = `
        <h3><i class='bx ${categoryInfo.icon}'></i> ${categoryInfo.title}</h3>
        ${topControls}
        <ul class="task-list">
            ${tasksHTML}
        </ul>
        ${bottomControls}
    `;

    // Function to handle auto-assign
    const autoAssignResponsavel = () => {
        if (isMarketplace && !mpObj.responsavel && currentUsername) {
            mpObj.responsavel = currentUsername;
            const nameEl = card.querySelector('.responsavel-name');
            if (nameEl) nameEl.textContent = currentUsername;
        }
    };

    // Attach events directly to the card
    const checkboxes = card.querySelectorAll('.task-checkbox');
    checkboxes.forEach(cb => {
        cb.addEventListener('change', (e) => {
            const taskId = e.target.dataset.id;
            const task = tasks.find(t => t.id === taskId);
            task.completed = e.target.checked;
            autoAssignResponsavel();
            saveProductToDB(product);
        });
    });

    if (isMarketplace) {
        const naoPossivelCb = card.querySelector('.nao-possivel-cb');
        const btnAssumir = card.querySelector('.btn-assumir');

        naoPossivelCb.addEventListener('change', (e) => {
            mpObj.naoPossivel = e.target.checked;
            autoAssignResponsavel();
            saveProductToDB(product);
        });

        if (btnAssumir) {
            btnAssumir.addEventListener('click', () => {
                mpObj.responsavel = currentUsername;
                saveProductToDB(product);
                // We re-render the view to update the UI cleanly
                renderDetailView(product);
            });
        }
    }

    return card;
}

// Setup Event Listeners
searchInput.addEventListener('input', (e) => {
    renderProducts(e.target.value);
});

btnNewProduct.addEventListener('click', () => {
    modalNewProduct.classList.remove('hidden');
    inputNewProductName.focus();
});

btnCloseModal.addEventListener('click', () => {
    modalNewProduct.classList.add('hidden');
    inputNewProductName.value = '';
});

btnSaveProduct.addEventListener('click', async () => {
    const name = inputNewProductName.value.trim();
    if (name) {
        const newProduct = {
            id: 'p_' + Date.now(),
            name: name,
            sku: document.getElementById('new-product-sku').value.trim(),
            olistId: document.getElementById('new-product-olist-id').value,
            title100: document.getElementById('new-product-title100').value.trim(),
            title60: document.getElementById('new-product-title60').value.trim(),
            createdAt: new Date().toISOString(),
            // Deep copy default tasks
            checklists: JSON.parse(JSON.stringify(defaultTasks))
        };
        
        await saveProductToDB(newProduct);
        
        modalNewProduct.classList.add('hidden');
        inputNewProductName.value = '';
        document.getElementById('new-product-sku').value = '';
        document.getElementById('new-product-olist-id').value = '';
        document.getElementById('new-product-title100').value = '';
        document.getElementById('new-product-title60').value = '';
        document.getElementById('counter-title100').innerText = '0/100';
        document.getElementById('counter-title60').innerText = '0/60';
    }
});

inputNewProductName.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        btnSaveProduct.click();
    }
});

btnDeleteProduct.addEventListener('click', async () => {
    if (!currentProductId) {
        alert("Erro: Produto não selecionado.");
        return;
    }
    
    const confirmDelete = confirm("Tem certeza que deseja excluir este produto? Essa ação não pode ser desfeita e vai apagar para toda a equipe.");
    if (confirmDelete) {
        const originalText = btnDeleteProduct.innerHTML;
        try {
            btnDeleteProduct.innerHTML = "<i class='bx bx-loader-alt bx-spin'></i> Excluindo...";
            btnDeleteProduct.disabled = true;
            btnDeleteProduct.style.opacity = '0.5';
            
            await deleteDoc(doc(db, "products", currentProductId));
            
            // Voltar para a tela inicial
            currentProductId = null;
            viewDetails.classList.remove('active');
            viewList.classList.remove('hidden');
            
            setTimeout(() => {
                viewDetails.classList.add('hidden');
                viewList.classList.add('active');
            }, 50);
            
        } catch (e) {
            alert("Erro ao excluir o produto: " + e.message);
        } finally {
            btnDeleteProduct.innerHTML = originalText;
            btnDeleteProduct.disabled = false;
            btnDeleteProduct.style.opacity = '1';
        }
    }
});

btnBack.addEventListener('click', () => {
    viewDetails.classList.remove('active');
    viewList.classList.remove('hidden');
    renderProducts(searchInput.value);
    
    setTimeout(() => {
        viewDetails.classList.add('hidden');
        viewList.classList.add('active');
        currentProductId = null;
    }, 50);
});

// ==========================================
// CONFIGURAÇÕES DO OLIST / TINY (OAUTH)
// ==========================================
const API_BASE_URL = 'http://localhost:3000';
const btnSettings = document.getElementById('btn-settings');
const modalSettings = document.getElementById('settings-modal');
const btnCloseSettings = document.getElementById('btn-close-settings');

if (btnSettings && modalSettings && btnCloseSettings) {
    btnSettings.addEventListener('click', () => {
        modalSettings.classList.remove('hidden');
    });
    btnCloseSettings.addEventListener('click', () => {
        modalSettings.classList.add('hidden');
    });
}

const spanRedirect = document.getElementById('oauth-redirect-uri');
const inputClientId = document.getElementById('oauth-client-id');
const inputClientSecret = document.getElementById('oauth-client-secret');
const btnOAuthEdit = document.getElementById('btn-oauth-edit');
const btnOAuthSave = document.getElementById('btn-oauth-save');

if (spanRedirect) {
    // A URL de callback precisa apontar para o servidor Node.js
    const finalRedirectUri = API_BASE_URL + '/callback';
    spanRedirect.innerText = finalRedirectUri;

    // Buscar config inicial
    inputClientId.value = 'Carregando do servidor...';
    inputClientSecret.type = 'text';
    inputClientSecret.value = 'Aguarde...';
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15s timeout
    
    fetch(API_BASE_URL + '/api/config', { signal: controller.signal })
        .then(res => {
            clearTimeout(timeoutId);
            if (!res.ok) throw new Error('Servidor indisponivel');
            return res.json();
        })
        .then(data => {
            inputClientSecret.type = 'password';
            inputClientId.value = data.client_id || '';
            inputClientSecret.value = data.client_secret || '';
        })
        .catch(err => {
            console.log('Erro ao buscar config do OAuth', err);
            inputClientId.value = 'Erro de Conexao (Servidor Node Desligado?)';
            inputClientSecret.type = 'text';
            inputClientSecret.value = 'Ligue o servidor local com node server.js';
        });

    btnOAuthEdit.addEventListener('click', () => {
        inputClientId.removeAttribute('readonly');
        inputClientSecret.removeAttribute('readonly');
        
        inputClientId.style.opacity = '1';
        inputClientSecret.style.opacity = '1';
        
        btnOAuthSave.removeAttribute('disabled');
        btnOAuthSave.style.opacity = '1';
        btnOAuthSave.style.cursor = 'pointer';
    });

    btnOAuthSave.addEventListener('click', async () => {
        btnOAuthSave.innerHTML = '<i class=\'bx bx-loader-alt bx-spin\'></i> Salvando...';
        
        try {
            const res = await fetch(API_BASE_URL + '/api/config', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    redirect_uri: finalRedirectUri,
                    client_id: inputClientId.value.trim(),
                    client_secret: inputClientSecret.value.trim()
                })
            });

            if (res.ok) {
                alert('Credenciais salvas com sucesso!');
                inputClientId.setAttribute('readonly', 'true');
                inputClientSecret.setAttribute('readonly', 'true');
                
                inputClientId.style.opacity = '0.7';
                inputClientSecret.style.opacity = '0.7';
                
                btnOAuthSave.setAttribute('disabled', 'true');
                btnOAuthSave.style.opacity = '0.5';
                btnOAuthSave.style.cursor = 'not-allowed';
            } else {
                alert('Erro ao salvar as credenciais no servidor.');
            }
        } catch(e) {
            alert('Erro de comunicacao com o servidor local.');
        }
        btnOAuthSave.innerHTML = '<i class=\'bx bx-save\'></i> Salvar';
    });

    const btnOAuthConnect = document.getElementById('btn-oauth-connect');
    const oauthOverlay = document.getElementById('oauth-loading-overlay');
    const oauthProgress = document.getElementById('oauth-loading-progress');
    const oauthTitle = document.getElementById('oauth-loading-title');
    const oauthSubtitle = document.getElementById('oauth-loading-subtitle');
    
    let fakeProgressInterval;

    btnOAuthConnect.addEventListener('click', () => {
        const clientId = inputClientId.value.trim();
        const redirectUri = finalRedirectUri;
        
        if (!clientId || !inputClientSecret.value.trim()) {
            alert('Preencha o Client ID e Client Secret antes de conectar.');
            return;
        }

        // Subir Overlay
        modalSettings.classList.add('hidden'); // fechar modal de config
        oauthOverlay.classList.remove('hidden');
        oauthTitle.innerText = 'Aguardando Autorizacao...';
        oauthSubtitle.innerText = 'Siga as instrucoes na janela pop-up do Tiny.';
        oauthProgress.innerText = '0%';
        
        let percent = 0;
        fakeProgressInterval = setInterval(() => {
            if (percent < 85) {
                percent += Math.floor(Math.random() * 3) + 1;
                if (percent > 85) percent = 85;
                oauthProgress.innerText = percent + '%';
            }
        }, 800);

        // Abrir Popup
        const authUrl = 'https://accounts.tiny.com.br/realms/tiny/protocol/openid-connect/auth?client_id=' + encodeURIComponent(clientId) + '&redirect_uri=' + encodeURIComponent(redirectUri) + '&scope=openid&response_type=code';
        const popup = window.open(authUrl, 'TinyAuth', 'width=600,height=700,status=yes,scrollbars=yes');

        if (!popup) {
            clearInterval(fakeProgressInterval);
            oauthOverlay.classList.add('hidden');
            alert('O Pop-up foi bloqueado pelo navegador. Por favor, permita pop-ups para este site.');
        }
    });

    // Ouvir mensagem de sucesso do popup
    window.addEventListener('message', (event) => {
        if (event.data === 'oauth_success') {
            clearInterval(fakeProgressInterval);
            oauthProgress.innerText = '100%';
            oauthTitle.innerText = 'Autenticacao Concluida!';
            oauthSubtitle.innerText = 'Credenciais prontas. Sincronizando...';
            
            setTimeout(() => {
                oauthOverlay.classList.add('hidden');
            }, 1500);
        } else if (event.data === 'oauth_error') {
            clearInterval(fakeProgressInterval);
            oauthProgress.innerText = 'Erro';
            oauthTitle.innerText = 'Falha na Autenticacao';
            oauthSubtitle.innerText = 'Nao foi possivel autorizar o aplicativo.';
            setTimeout(() => oauthOverlay.classList.add('hidden'), 3000);
        }
    });
}

// ==========================================
// LÓGICA DE CONTADORES E AUTOCOMPLETE (TINY)
// ==========================================

function setupCharacterCounter(inputId, counterId, max) {
    const input = document.getElementById(inputId);
    const counter = document.getElementById(counterId);
    if (!input || !counter) return;
    
    input.addEventListener('input', () => {
        counter.innerText = `${input.value.length}/${max}`;
    });
}

// Modal Novo Produto
setupCharacterCounter('new-product-title100', 'counter-title100', 100);
setupCharacterCounter('new-product-title60', 'counter-title60', 60);

// Tela de Detalhes
setupCharacterCounter('detail-product-title100', 'detail-counter-title100', 100);
setupCharacterCounter('detail-product-title60', 'detail-counter-title60', 60);

async function saveProductDetails() {
    if (!currentProductId) return;
    try {
        const productRef = doc(db, 'products', currentProductId);
        await setDoc(productRef, {
            sku: detailProductSku.value.trim(),
            olistId: document.getElementById('detail-product-olist-id').value,
            title100: detailProductTitle100.value.trim(),
            title60: detailProductTitle60.value.trim(),
            updatedAt: new Date().toISOString()
        }, { merge: true });
        // Mostrar mini notificação visual (opcional) para dar feedback que salvou
        console.log('Detalhes salvos automaticamente.');
    } catch(e) {
        console.error('Erro ao salvar detalhes:', e);
    }
}

// Salvar Detalhes automaticamente no blur
if (detailProductTitle100) {
    detailProductTitle100.addEventListener('blur', saveProductDetails);
}
if (detailProductTitle60) {
    detailProductTitle60.addEventListener('blur', saveProductDetails);
}

// Autocomplete de SKU do Tiny/Olist
function setupSkuAutocomplete(inputId, hiddenId, dropdownId) {
    const input = document.getElementById(inputId);
    const hidden = document.getElementById(hiddenId);
    const dropdown = document.getElementById(dropdownId);
    let searchTimer;
    
    if (!input || !hidden || !dropdown) return;
    
    input.addEventListener('input', () => {
        clearTimeout(searchTimer);
        const termo = input.value.trim();
        
        if (termo.length < 3) {
            dropdown.classList.add('hidden');
            dropdown.innerHTML = '';
            // Se o usuário apagar tudo, limpa o hidden
            if (termo.length === 0) hidden.value = '';
            return;
        }
        
        searchTimer = setTimeout(async () => {
            dropdown.classList.remove('hidden');
            dropdown.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-secondary); font-size: 0.85rem;"><i class="bx bx-loader-alt bx-spin"></i> Buscando no Olist...</div>';
            
            try {
                // Tenta puxar da API Node.js
                const response = await fetch(`${API_BASE_URL}/api/produtos?pesquisa=${encodeURIComponent(termo)}`);
                if (!response.ok) throw new Error('Falha na API');
                
                const data = await response.json();
                const itens = data.itens || [];
                
                if (itens.length === 0) {
                    dropdown.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--text-secondary); font-size: 0.85rem;">Nenhum produto encontrado.</div>';
                    return;
                }
                
                dropdown.innerHTML = itens.map(item => `
                    <div class="sku-search-item" style="padding: 0.75rem 1rem; border-bottom: 1px solid var(--border-color); cursor: pointer; transition: background 0.2s;" data-sku="${item.sku || ''}" data-id="${item.id || ''}" data-name="${(item.descricao || '').replace(/"/g, '&quot;')}">
                        <div style="font-weight: bold; font-size: 0.85rem; color: var(--text-primary); pointer-events: none;">${item.sku}</div>
                        <div style="font-size: 0.75rem; color: var(--text-secondary); pointer-events: none; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.descricao}</div>
                    </div>
                `).join('');
                
                // Add click events
                dropdown.querySelectorAll('.sku-search-item').forEach(el => {
                    el.addEventListener('click', () => {
                        input.value = el.getAttribute('data-sku');
                        hidden.value = el.getAttribute('data-id');
                        // Se estiver no modal de novo produto e o nome estiver vazio, preenche o nome
                        if (inputId === 'new-product-sku' && document.getElementById('new-product-name').value.trim() === '') {
                            document.getElementById('new-product-name').value = el.getAttribute('data-name');
                        }
                        dropdown.classList.add('hidden');
                        
                        // Se estiver na tela de detalhes, auto-salva após selecionar o sku
                        if (inputId === 'detail-product-sku') {
                            saveProductDetails();
                        }
                    });
                });
                
            } catch(e) {
                console.error(e);
                dropdown.innerHTML = '<div style="padding: 1rem; text-align: center; color: var(--danger-color); font-size: 0.85rem;">Erro ao buscar produtos.</div>';
            }
        }, 800); // 800ms debounce
    });
    
    // Esconder dropdown ao clicar fora
    document.addEventListener('click', (e) => {
        if (!input.contains(e.target) && !dropdown.contains(e.target)) {
            dropdown.classList.add('hidden');
        }
    });
}

setupSkuAutocomplete('new-product-sku', 'new-product-olist-id', 'sku-search-results');
setupSkuAutocomplete('detail-product-sku', 'detail-product-olist-id', 'detail-sku-search-results');


