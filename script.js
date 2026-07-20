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
        
        // Start fetching data from Firestore
        startProductsListener();
    } else {
        // User is logged out
        loginScreen.classList.remove('hidden');
        appContainer.style.display = 'none';
        btnLogout.classList.add('hidden');
        btnNewProductHeader.classList.add('hidden');
        btnExportProducts.classList.add('hidden');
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
                <div class="product-meta">Criado em ${new Date(product.createdAt).toLocaleDateString('pt-BR')}</div>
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
    });
}

// Open Product Details
function openProductDetails(productId) {
    currentProductId = productId;
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    detailProductName.textContent = product.name;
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
            createdAt: new Date().toISOString(),
            // Deep copy default tasks
            checklists: JSON.parse(JSON.stringify(defaultTasks))
        };
        
        await saveProductToDB(newProduct);
        
        modalNewProduct.classList.add('hidden');
        inputNewProductName.value = '';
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
