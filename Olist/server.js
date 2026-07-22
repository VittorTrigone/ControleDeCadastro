import express from 'express';
import cors from 'cors';
import { initializeApp } from "firebase/app";
import { getFirestore, doc, getDoc, setDoc } from "firebase/firestore";

// Configuração do Firebase
const firebaseConfig = {
    apiKey: "AIzaSyCQ1M_sq7lxtpIsnS4Z17ap5IqcOmUEqSM",
    authDomain: "cadastrosprodutos-d1372.firebaseapp.com",
    projectId: "cadastrosprodutos-d1372",
    storageBucket: "cadastrosprodutos-d1372.firebasestorage.app",
    messagingSenderId: "668654128065",
    appId: "1:668654128065:web:6e18f23027b14dca2f2da5"
};

const firebaseApp = initializeApp(firebaseConfig);
const db = getFirestore(firebaseApp);

const app = express();
app.use(cors());
app.use(express.json());

// Rota raiz apenas para mostrar que o servidor está vivo
app.get('/', (req, res) => {
    res.send('API Backend EstoquePRO Olist funcionando e escutando conexões!');
}); 

let catalogoEmMemoria = []; 

async function lerConfig() {
    try {
        const docRef = doc(db, 'auth_config', '1');
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) {
            return docSnap.data();
        }
    } catch(e) {
        console.error("Erro lendo config do Firebase:", e);
    }
    
    return {
        client_id: "",
        client_secret: "",
        redirect_uri: "http://localhost:3000/callback",
        access_token: "",
        refresh_token: ""
    };
}

async function salvarConfig(config) {
    try {
        await setDoc(doc(db, 'auth_config', '1'), {
            client_id: config.client_id,
            client_secret: config.client_secret,
            redirect_uri: config.redirect_uri,
            access_token: config.access_token,
            refresh_token: config.refresh_token
        }, { merge: true });
    } catch(error) {
        console.error("Erro ao salvar config no Firebase:", error);
    }
}

async function renovarToken() {
    const config = await lerConfig();
    console.log('🔄 Renovando token de acesso...');

    const url = 'https://accounts.tiny.com.br/realms/tiny/protocol/openid-connect/token';
    const params = new URLSearchParams({
        'grant_type': 'refresh_token',
        'client_id': config.client_id,
        'client_secret': config.client_secret,
        'refresh_token': config.refresh_token
    });

    const resposta = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: params
    });

    if (!resposta.ok) {
        throw new Error('Falha ao renovar o token. O refresh_token pode ter vencido.');
    }

    const dados = await resposta.json();
    config.access_token = dados.access_token;
    if (dados.refresh_token) config.refresh_token = dados.refresh_token; 
    
    await salvarConfig(config);
    return config.access_token;
}

async function sincronizarCatalogo() {
    console.log('\n📥 Iniciando download do catálogo...');
    try {
        let config = await lerConfig();
        
        if (!config.access_token || !config.refresh_token) {
            console.log('⚠️ Tokens de acesso ausentes. A sincronização do catálogo foi suspensa até que o OAuth seja feito.');
            return;
        }

        let offset = 0;
        const limit = 100;
        let todosOsProdutos = [];
        let temMaisPaginas = true;

        while(temMaisPaginas) {
            const url = `https://api.tiny.com.br/public-api/v3/produtos?limit=${limit}&offset=${offset}`;
            await new Promise(r => setTimeout(r, 400));
            let resposta = await fetchComRetry(url);

            if (resposta.ok) {
                const dados = await resposta.json();
                const itens = dados.itens || [];
                
                if (itens.length > 0) {
                    todosOsProdutos = [...todosOsProdutos, ...itens];
                    console.log(`Página baixada! Já temos ${todosOsProdutos.length} produtos...`);
                    offset += limit; 
                } else {
                    temMaisPaginas = false; 
                }
            } else {
                console.error('❌ Falha ao tentar puxar a página:', await resposta.text());
                temMaisPaginas = false;
            }
        }

        catalogoEmMemoria = todosOsProdutos;
        console.log(`✅ Sincronização de catálogo concluída! Total: ${catalogoEmMemoria.length} produtos.\n`);
        
        // Sincroniza vendas via Pedidos em segundo plano após o catálogo
        sincronizarVendasPorPedidos();
    } catch (e) {
        console.error('❌ Erro crítico em sincronizarCatalogo:', e);
    }
}

async function fetchComRetry(url, options = {}, maxRetries = 5) {
    let config = await lerConfig();
    let opts = {
        ...options,
        headers: {
            'Authorization': `Bearer ${config.access_token}`,
            ...(options.headers || {})
        }
    };
    
    for (let i = 1; i <= maxRetries; i++) {
        let resposta = await fetch(url, opts);
        
        if (resposta.status === 401) {
            try {
                config.access_token = await renovarToken();
                opts.headers['Authorization'] = `Bearer ${config.access_token}`;
                resposta = await fetch(url, opts);
            } catch(e) {
                return resposta;
            }
        }
        
        if (resposta.status === 429) {
            const delay = 1500 * i;
            console.log(`⏳ Rate limit 429. Aguardando ${delay}ms... (tentativa ${i}/${maxRetries})`);
            await new Promise(r => setTimeout(r, delay));
            continue;
        }
        
        return resposta;
    }
    return await fetch(url, opts);
}

let vendasPorProdutoMap = {};

async function sincronizarVendasPorPedidos() {
    console.log('\n🛍️ Iniciando sincronização de vendas por pedidos (janelas de 7 dias)...');
    try {
        let config = await lerConfig();
        if (!config.access_token) return;

        // Criar 4 janelas de 7 dias cobrindo os últimos 28 dias
        const hoje = new Date();
        const janelas = [];
        for (let i = 0; i < 4; i++) {
            const dEnd = new Date(hoje);
            dEnd.setDate(dEnd.getDate() - (i * 7));
            const dStart = new Date(dEnd);
            dStart.setDate(dStart.getDate() - 7);

            janelas.push({
                dataInicial: dStart.toISOString().split('T')[0],
                dataFinal: dEnd.toISOString().split('T')[0]
            });
        }

        for (const janela of janelas) {
            let offset = 0;
            const limit = 100;
            let temMaisPaginas = true;

            while (temMaisPaginas) {
                const url = `https://api.tiny.com.br/public-api/v3/pedidos?dataInicial=${janela.dataInicial}&dataFinal=${janela.dataFinal}&limit=${limit}&offset=${offset}&orderBy=desc`;
                let resposta = await fetchComRetry(url);

                if (!resposta.ok) break;

                const data = await resposta.json();
                const pedidos = data.itens || [];

                if (pedidos.length === 0) {
                    temMaisPaginas = false;
                    break;
                }

                for (const p of pedidos) {
                    // Descarta pedidos cancelados (situação 2)
                    if (p.situacao === 2) continue;

                    try {
                        await new Promise(r => setTimeout(r, 1000)); // 1000ms de delay seguro para não estourar o limite da API do Tiny
                        const urlDet = `https://api.tiny.com.br/public-api/v3/pedidos/${p.id}`;
                        let resDet = await fetchComRetry(urlDet);

                        if (resDet.ok) {
                            const det = await resDet.json();
                            const itens = det.itens || [];
                            for (const item of itens) {
                                const prodId = String(item.produto?.id || item.idProduto || '');
                                const skuCandidate = item.produto?.sku || item.produto?.codigo || item.sku || item.codigo || '';
                                const rawSku = String(skuCandidate).trim();
                                const lowerSku = rawSku.toLowerCase();

                                if (prodId) {
                                    vendasPorProdutoMap[prodId] = (vendasPorProdutoMap[prodId] || 0) + 1;
                                }
                                if (rawSku) {
                                    vendasPorProdutoMap[rawSku] = (vendasPorProdutoMap[rawSku] || 0) + 1;
                                    vendasPorProdutoMap[lowerSku] = (vendasPorProdutoMap[lowerSku] || 0) + 1;
                                }
                            }
                        }
                    } catch(errDet) {
                        console.error(`Erro ao detalhar pedido ${p.id}:`, errDet);
                    }
                }

                if (pedidos.length < limit) {
                    temMaisPaginas = false;
                } else {
                    offset += limit;
                }
            }
        }

        console.log(`✅ Sincronização de vendas por pedidos concluída! Total de produtos com vendas: ${Object.keys(vendasPorProdutoMap).length}`);

        // Atualiza os produtos no Firebase Firestore com o número de vendas apurado
        try {
            const querySnapshot = await getDocs(collection(db, 'products'));
            for (const docSnap of querySnapshot.docs) {
                const data = docSnap.data();
                const sku = String(data.sku || '').trim();
                const lowerSku = sku.toLowerCase();
                const olistId = String(data.olistId || '').trim();

                let qtdVendas = 0;
                if (olistId && vendasPorProdutoMap[olistId] !== undefined) {
                    qtdVendas = vendasPorProdutoMap[olistId];
                } else if (sku && vendasPorProdutoMap[sku] !== undefined) {
                    qtdVendas = vendasPorProdutoMap[sku];
                } else if (lowerSku && vendasPorProdutoMap[lowerSku] !== undefined) {
                    qtdVendas = vendasPorProdutoMap[lowerSku];
                }

                if (qtdVendas > 0 && data.vendas !== qtdVendas) {
                    console.log(`📌 Atualizando produto ${data.name} (${sku}) no Firebase com ${qtdVendas} vendas.`);
                    await setDoc(doc(db, 'products', docSnap.id), { vendas: qtdVendas, updatedAt: new Date().toISOString() }, { merge: true });
                }
            }
        } catch(errFb) {
            console.error('Erro ao atualizar vendas no Firebase:', errFb);
        }

    } catch (e) {
        console.error('❌ Erro na sincronização de vendas por pedidos:', e);
    }
}

setInterval(sincronizarCatalogo, 1000 * 60 * 10);
setInterval(sincronizarVendasPorPedidos, 1000 * 60 * 15);

app.get('/api/debug-produto', (req, res) => {
    res.json({ produto: catalogoEmMemoria.length > 0 ? catalogoEmMemoria[0] : null });
});

app.get('/api/debug-raw', (req, res) => {
    const termo = (req.query.pesquisa || '').toLowerCase().trim();
    const resultados = catalogoEmMemoria.filter(produto => {
        const nome = (produto.descricao || '').toLowerCase();
        const sku = (produto.sku || '').toLowerCase();
        return nome.includes(termo) || sku.includes(termo);
    });
    res.json({ itens: resultados.slice(0, 10) });
});

app.get('/api/debug-vendas', (req, res) => {
    res.json({
        totalMapeados: Object.keys(vendasPorProdutoMap).length,
        amostra: Object.entries(vendasPorProdutoMap).slice(0, 30)
    });
});

app.get('/api/produtos/:id/vendas', async (req, res) => {
    try {
        const rawParam = String(req.params.id || '').trim();
        const lowerParam = rawParam.toLowerCase();

        // 1. Busca no mapa de vendas por pedidos em memória (por ID ou SKU)
        if (vendasPorProdutoMap[rawParam] !== undefined) {
            return res.json({ vendas: vendasPorProdutoMap[rawParam] });
        }
        if (vendasPorProdutoMap[lowerParam] !== undefined) {
            return res.json({ vendas: vendasPorProdutoMap[lowerParam] });
        }

        // 2. Se for SKU, busca pelo ID resolvido do catálogo em memória
        const encontrado = catalogoEmMemoria.find(p => String(p.sku || '').toLowerCase().trim() === lowerParam || String(p.id) === rawParam);
        if (encontrado) {
            if (encontrado.id && vendasPorProdutoMap[String(encontrado.id)] !== undefined) {
                return res.json({ vendas: vendasPorProdutoMap[String(encontrado.id)] });
            }
            if (encontrado.sku && vendasPorProdutoMap[String(encontrado.sku).toLowerCase().trim()] !== undefined) {
                return res.json({ vendas: vendasPorProdutoMap[String(encontrado.sku).toLowerCase().trim()] });
            }
        }

        res.json({ vendas: 0 });
    } catch(e) {
        res.status(500).json({ vendas: 0, error: e.message });
    }
});

app.get('/api/produtos', (req, res) => {
    const termoPesquisa = (req.query.pesquisa || '').toLowerCase().trim();
    
    // Filtra apenas produtos ativos e oculta os produtos "Pai" (pois as variações é que vão para a prateleira)
    const produtosAtivos = catalogoEmMemoria.filter(p => {
        const ativo = !p.situacao || p.situacao === 'A';
        const isPai = p.tipoVariacao === 'P' || p.tipo_variacao === 'P' || p.classe_produto === 'P';
        return ativo && !isPai;
    });

    if (!termoPesquisa) {
        return res.json({ itens: produtosAtivos.slice(0, 100) });
    }

    const resultados = produtosAtivos.filter(produto => {
        const nome = (produto.descricao || '').toLowerCase();
        const sku = (produto.sku || '').toLowerCase();
        return nome.includes(termoPesquisa) || sku.includes(termoPesquisa);
    });

    res.json({ itens: resultados });
});

app.post('/api/produtos/batch', async (req, res) => {
    const skus = req.body.skus || [];
    if (!Array.isArray(skus) || skus.length === 0) {
        return res.json({ itens: [] });
    }
    
    // Normalize skus array to lowercase for comparison
    const lowerSkus = skus.map(s => String(s).toLowerCase().trim());
    
    // Busca os produtos no catálogo em memória sem filtrar por 'ativo' ou 'pai',
    // pois se o usuário tem o produto na estante, ele quer ver o estoque dele de qualquer forma.
    const resultados = catalogoEmMemoria.filter(p => lowerSkus.includes(String(p.sku || '').toLowerCase().trim()));
    
    let config = await lerConfig();
    if (!config || !config.access_token) {
        return res.json({ itens: resultados });
    }

    const itensComEstoque = [];
    for (const prod of resultados) {
        let saldo_real = 0;
        try {
            // Buscando especificamente no endpoint de ESTOQUE do produto
            const url = `https://api.tiny.com.br/public-api/v3/estoque/${prod.id}`;
            let resposta = await fetch(url, { headers: { 'Authorization': `Bearer ${config.access_token}` } });
            
            if (resposta.status === 401) {
                config.access_token = await renovarToken();
                resposta = await fetch(url, { headers: { 'Authorization': `Bearer ${config.access_token}` } });
            }
            
            if (resposta.status === 429) {
                await new Promise(r => setTimeout(r, 1000));
                resposta = await fetch(url, { headers: { 'Authorization': `Bearer ${config.access_token}` } });
            }

            if (resposta.ok) {
                const detalhes = await resposta.json();
                // O usuario pediu o estoque DISPONÍVEL
                saldo_real = detalhes.disponivel !== undefined ? detalhes.disponivel : 0;
            }
        } catch(e) {
            console.error(`Erro ao buscar saldo do produto ${prod.id}:`, e);
        }
        itensComEstoque.push({ ...prod, saldo_real });
    }

    res.json({ itens: itensComEstoque });
});

app.put('/api/produtos/:id/localizacao', async (req, res) => {
    const idProduto = req.params.id;
    const novaLocalizacao = req.body.localizacao;
    let config = await lerConfig();

    try {
        console.log(`\n✏️ Alterando localização do produto ${idProduto} para: ${novaLocalizacao}`);
        
        const urlBusca = `https://api.tiny.com.br/public-api/v3/produtos/${idProduto}`;
        let resposta = await fetch(urlBusca, { 
            headers: { 'Authorization': `Bearer ${config.access_token}` }
        });

        if (resposta.status === 401) {
            config.access_token = await renovarToken();
            resposta = await fetch(urlBusca, { 
                headers: { 'Authorization': `Bearer ${config.access_token}` }
            });
        }

        if (!resposta.ok) throw new Error('Falha ao obter produto no Tiny.');
        const produtoCompleto = await resposta.json();

        if (!produtoCompleto.estoque) produtoCompleto.estoque = {};
        produtoCompleto.estoque.localizacao = novaLocalizacao;

        if (produtoCompleto.fornecedores && Array.isArray(produtoCompleto.fornecedores)) {
            produtoCompleto.fornecedores.forEach(fornecedor => {
                if (fornecedor.padrao === null || fornecedor.padrao === undefined) {
                    fornecedor.padrao = false;
                }
            });
        }

        const respostaUpdate = await fetch(urlBusca, {
            method: 'PUT',
            headers: { 
                'Authorization': `Bearer ${config.access_token}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(produtoCompleto)
        });

        if (!respostaUpdate.ok) {
            const erroTiny = await respostaUpdate.text();
            console.error(`\n❌ O Tiny recusou a atualização do produto ${idProduto}!`);
            console.error(`Motivo revelado pela API: ${erroTiny}\n`);
            throw new Error(`Tiny recusou: ${erroTiny}`);
        }

        const index = catalogoEmMemoria.findIndex(p => p.id == idProduto);
        if (index !== -1) {
            if (!catalogoEmMemoria[index].estoque) catalogoEmMemoria[index].estoque = {};
            catalogoEmMemoria[index].estoque.localizacao = novaLocalizacao;
        }

        console.log(`✅ Sucesso! Localização alterada.`);
        res.json({ sucesso: true });

    } catch (erro) {
        console.error('💥 Erro no processo:', erro.message);
        res.status(500).json({ erro: erro.message });
    }
});

app.get('/api/status', async (req, res) => {
    try {
        let config = await lerConfig();
        if (!config.access_token || !config.refresh_token) {
            return res.json({ conectado: false });
        }

        // Testar de verdade se o token funciona batendo na API do Tiny
        const urlPing = 'https://erp.tiny.com.br/public-api/v3/info'; // Endpoint leve
        let resposta = await fetch(urlPing, { 
            headers: { 'Authorization': `Bearer ${config.access_token}` }
        });

        if (resposta.status === 401) {
            try {
                // Tenta renovar. Se falhar, o refresh_token morreu.
                config.access_token = await renovarToken();
                return res.json({ conectado: true });
            } catch(e) {
                // Refresh token expirou! Limpa os tokens do banco para o UI saber.
                config.access_token = null;
                config.refresh_token = null;
                await salvarConfig(config);
                return res.json({ conectado: false });
            }
        }

        res.json({ conectado: true });

    } catch(err) {
        res.status(500).json({ erro: 'Erro ao checar status' });
    }
});

app.get('/api/config', async (req, res) => {
    try {
        const config = await lerConfig();
        res.json({
            client_id: config.client_id || '',
            client_secret: config.client_secret || '',
            redirect_uri: config.redirect_uri || 'http://localhost:3000/callback'
        });
    } catch(err) {
        res.status(500).json({ erro: 'Erro ao ler config' });
    }
});

app.post('/api/config', async (req, res) => {
    try {
        const { client_id, client_secret, redirect_uri } = req.body;
        let config = await lerConfig();
        
        config.client_id = client_id || config.client_id;
        config.client_secret = client_secret || config.client_secret;
        config.redirect_uri = redirect_uri || config.redirect_uri;
        
        await salvarConfig(config);
        console.log('🔒 Credenciais OAuth atualizadas via painel no Supabase.');
        res.json({ sucesso: true });
    } catch(err) {
        res.status(500).json({ erro: 'Erro ao salvar config' });
    }
});

app.get('/callback', async (req, res) => {
    const code = req.query.code;
    const config = await lerConfig();
    
    if (!code) {
        return res.send('<script>window.opener.postMessage("oauth_error", "*"); window.close();</script>');
    }

    try {
        const url = 'https://accounts.tiny.com.br/realms/tiny/protocol/openid-connect/token';
        const params = new URLSearchParams({
            'grant_type': 'authorization_code',
            'client_id': config.client_id,
            'client_secret': config.client_secret,
            'redirect_uri': config.redirect_uri,
            'code': code
        });

        const resposta = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: params
        });

        if (!resposta.ok) {
            console.error('❌ Falha ao trocar código pelo token:', await resposta.text());
            return res.send('<script>window.opener.postMessage("oauth_error", "*"); window.close();</script>');
        }

        const dados = await resposta.json();
        config.access_token = dados.access_token;
        if (dados.refresh_token) config.refresh_token = dados.refresh_token; 
        
        await salvarConfig(config);
        console.log('✅ OAuth Finalizado: Novos tokens recebidos e salvos no Supabase!');
        
        sincronizarCatalogo();

        res.send('<script>window.opener.postMessage("oauth_success", "*"); window.close();</script>');

    } catch (erro) {
        console.error('💥 Erro na rota /callback:', erro);
        res.send('<script>window.opener.postMessage("oauth_error", "*"); window.close();</script>');
    }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, async () => {
    console.log(`🚀 Motor ligado na porta ${PORT}`);
    await sincronizarCatalogo();
});