// ============================================
// POKÉMON SPA GAME - Main Application
// ============================================

// ============================================
// STORE - Application State Management
// ============================================
const Store = {
    state: {
        capturedPokemon: [],
        currentOffset: 0,
        isLoading: false
    },
    
    init() {
        const saved = localStorage.getItem('capturedPokemon');
        if (saved) {
            try {
                this.state.capturedPokemon = JSON.parse(saved);
            } catch (e) {
                this.state.capturedPokemon = [];
            }
        }
    },
    
    getCapturedPokemon() {
        return this.state.capturedPokemon;
    },
    
    isCaptured(pokemonId) {
        return this.state.capturedPokemon.some(p => p.id === pokemonId);
    },
    
    addCapturedPokemon(pokemon) {
        if (!this.isCaptured(pokemon.id)) {
            const capturedData = {
                id: pokemon.id,
                name: pokemon.name,
                sprite: pokemon.sprites?.other?.['official-artwork']?.front_default || 
                       pokemon.sprites?.front_default,
                types: pokemon.types
            };
            this.state.capturedPokemon.push(capturedData);
            this.saveToLocalStorage();
            return true;
        }
        return false;
    },
    
    removeCapturedPokemon(pokemonId) {
        this.state.capturedPokemon = this.state.capturedPokemon.filter(
            p => p.id !== pokemonId
        );
        this.saveToLocalStorage();
        return true;
    },
    
    saveToLocalStorage() {
        try {
            localStorage.setItem('capturedPokemon', JSON.stringify(this.state.capturedPokemon));
        } catch (e) {
            console.error('Error saving to localStorage:', e);
        }
    }
};

// ============================================
// POKEMON API - Service Layer
// ============================================
const PokemonAPI = {
    BASE_URL: 'https://pokeapi.co/api/v2',
    cache: new Map(),
    
    async getPokemonList(offset = 0, limit = 20) {
        const cacheKey = `list_${offset}_${limit}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }
        
        try {
            const response = await fetch(`${this.BASE_URL}/pokemon?offset=${offset}&limit=${limit}`);
            if (!response.ok) throw new Error('Failed to fetch Pokémon list');
            
            const data = await response.json();
            const pokemonDetails = await Promise.all(
                data.results.map(pokemon => this.getPokemonByUrl(pokemon.url))
            );
            
            const result = { ...data, results: pokemonDetails };
            this.cache.set(cacheKey, result);
            return result;
        } catch (error) {
            console.error('Error fetching Pokémon list:', error);
            throw error;
        }
    },
    
    async getPokemon(id) {
        const cacheKey = `pokemon_${id}`;
        if (this.cache.has(cacheKey)) {
            return this.cache.get(cacheKey);
        }
        
        try {
            const response = await fetch(`${this.BASE_URL}/pokemon/${id}`);
            if (!response.ok) throw new Error(`Failed to fetch Pokémon with id: ${id}`);
            const data = await response.json();
            this.cache.set(cacheKey, data);
            return data;
        } catch (error) {
            console.error(`Error fetching Pokémon ${id}:`, error);
            throw error;
        }
    },
    
    async getPokemonByUrl(url) {
        if (this.cache.has(url)) {
            return this.cache.get(url);
        }
        
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error('Failed to fetch Pokémon from URL');
            const data = await response.json();
            this.cache.set(url, data);
            return data;
        } catch (error) {
            console.error('Error fetching Pokémon from URL:', error);
            throw error;
        }
    },
    
    async getRandomPokemon() {
        const randomId = Math.floor(Math.random() * 898) + 1;
        return this.getPokemon(randomId);
    }
};

// ============================================
// ROUTER - Hash-based Routing
// ============================================
const Router = {
    appElement: document.getElementById('app'),
    currentView: null,
    
    init() {
        const hash = window.location.hash || '#/';
        this.navigate(hash);
        window.addEventListener('hashchange', () => {
            this.navigate(window.location.hash);
        });
    },
    
    async navigate(hash) {
        const path = hash.replace('#', '');
        this.showLoading();
        
        try {
            let view;
            if (path === '/' || path === '') {
                view = await Home.render();
            } else if (path.startsWith('/pokemon/')) {
                const id = path.split('/')[2];
                view = await PokemonDetail.render(id);
            } else if (path === '/pokedex') {
                view = await Pokedex.render();
            } else if (path === '/battle') {
                view = await Battle.render();
            } else {
                view = this.renderNotFound();
            }
            
            this.render(view);
            this.attachEventListeners(path);
        } catch (error) {
            console.error('Navigation error:', error);
            this.render(this.renderError(error.message));
        }
    },
    
    render(html) {
        this.appElement.innerHTML = html;
        this.appElement.classList.add('page-enter');
        setTimeout(() => {
            this.appElement.classList.remove('page-enter');
        }, 300);
    },
    
    showLoading() {
        this.appElement.innerHTML = `
            <div class="flex flex-col items-center justify-center min-h-[400px]">
                <div class="pokeball-spinner"></div>
                <p class="mt-4 text-gray-600 dark:text-gray-400">Cargando Pokémon...</p>
            </div>
        `;
    },
    
    renderNotFound() {
        return `
            <div class="flex flex-col items-center justify-center min-h-[400px]">
                <i class="fas fa-exclamation-triangle text-6xl text-yellow-500 mb-4"></i>
                <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">Página no encontrada</h2>
                <p class="text-gray-600 dark:text-gray-400">Lo sentimos, la página que buscas no existe.</p>
                <a href="#/" class="mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                    Volver al inicio
                </a>
            </div>
        `;
    },
    
    renderError(message) {
        return `
            <div class="flex flex-col items-center justify-center min-h-[400px]">
                <i class="fas fa-exclamation-circle text-6xl text-red-500 mb-4"></i>
                <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">Error</h2>
                <p class="text-gray-600 dark:text-gray-400">${message || 'Ha ocurrido un error inesperado'}</p>
                <button onclick="location.reload()" class="mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                    Reintentar
                </button>
            </div>
        `;
    },
    
    attachEventListeners(path) {
        if (path === '/battle') {
            Battle.attachEventListeners();
        }
        if (path === '/') {
            Home.attachEventListeners();
        }
        if (path === '/pokedex') {
            Pokedex.attachEventListeners();
        }
    }
};

// ============================================
// HOME VIEW
// ============================================
const Home = {
    searchTerm: '',
    selectedType: '',
    currentOffset: 0,
    isLoading: false,
    allPokemon: [],
    
    async render() {
        this.currentOffset = 0;
        const data = await PokemonAPI.getPokemonList(0, 20);
        this.allPokemon = data.results;
        
        return `
            <div class="container mx-auto px-4 py-8">
                <h1 class="text-4xl font-bold text-gray-800 dark:text-white mb-8 text-center">
                    <i class="fas fa-pokeball text-red-500"></i> Pokédex
                </h1>
                
                <!-- Search and Filters -->
                <div class="flex flex-col sm:flex-row gap-4 mb-8">
                    <div class="flex-1">
                        <input type="text" 
                               id="searchInput"
                               placeholder="Buscar Pokémon por nombre o ID..." 
                               class="w-full px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                    </div>
                    <div class="flex gap-2">
                        <select id="typeFilter" 
                                class="px-4 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500">
                            <option value="">Todos los tipos</option>
                            ${this.getTypeOptions()}
                        </select>
                        <button id="loadMoreBtn" 
                                class="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                            <i class="fas fa-plus"></i> Cargar más
                        </button>
                    </div>
                </div>
                
                <!-- Pokémon Grid -->
                <div id="pokemonGrid" class="pokemon-grid">
                    ${this.renderPokemonCards(data.results)}
                </div>
                
                <div id="noResults" class="text-center text-gray-500 dark:text-gray-400 hidden">
                    <i class="fas fa-search text-4xl mb-4"></i>
                    <p>No se encontraron Pokémon</p>
                </div>
            </div>
        `;
    },
    
    getTypeOptions() {
        const types = ['normal', 'fire', 'water', 'grass', 'electric', 'ice', 'fighting', 'poison', 
                      'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dark', 'dragon', 
                      'steel', 'fairy'];
        return types.map(type => 
            `<option value="${type}">${type.charAt(0).toUpperCase() + type.slice(1)}</option>`
        ).join('');
    },
    
    renderPokemonCards(pokemonList) {
        const filtered = this.filterPokemon(pokemonList);
        if (filtered.length === 0) {
            document.getElementById('noResults')?.classList.remove('hidden');
            return '';
        }
        document.getElementById('noResults')?.classList.add('hidden');
        
        return filtered.map(pokemon => {
            const isCaptured = Store.isCaptured(pokemon.id);
            const types = pokemon.types.map(t => t.type.name);
            
            return `
                <div class="pokemon-card bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden hover:shadow-xl">
                    <div class="relative p-4 bg-gradient-to-b from-gray-50 dark:from-gray-700 to-transparent">
                        <div class="absolute top-2 right-2">
                            ${isCaptured ? '<i class="fas fa-check-circle text-green-500" title="Capturado"></i>' : ''}
                        </div>
                        <img src="${pokemon.sprites?.other?.['official-artwork']?.front_default || pokemon.sprites?.front_default}" 
                             alt="${pokemon.name}" 
                             class="w-full h-32 object-contain">
                    </div>
                    <div class="p-4">
                        <div class="flex justify-between items-start mb-2">
                            <h3 class="text-lg font-semibold text-gray-800 dark:text-white capitalize">
                                ${pokemon.name}
                            </h3>
                            <span class="text-sm text-gray-500 dark:text-gray-400">#${String(pokemon.id).padStart(3, '0')}</span>
                        </div>
                        <div class="flex flex-wrap gap-1">
                            ${types.map(type => `
                                <span class="type-${type} text-xs px-2 py-1 rounded-full text-white font-medium capitalize">
                                    ${type}
                                </span>
                            `).join('')}
                        </div>
                        <a href="#/pokemon/${pokemon.id}" 
                           class="mt-3 inline-block w-full text-center px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors text-sm">
                            Ver detalles
                        </a>
                    </div>
                </div>
            `;
        }).join('');
    },
    
    filterPokemon(pokemonList) {
        let filtered = pokemonList;
        
        // Search filter
        if (this.searchTerm) {
            const term = this.searchTerm.toLowerCase();
            filtered = filtered.filter(p => 
                p.name.toLowerCase().includes(term) || 
                p.id.toString().includes(term)
            );
        }
        
        // Type filter
        if (this.selectedType) {
            filtered = filtered.filter(p => 
                p.types.some(t => t.type.name === this.selectedType)
            );
        }
        
        return filtered;
    },
    
    attachEventListeners() {
        const searchInput = document.getElementById('searchInput');
        const typeFilter = document.getElementById('typeFilter');
        const loadMoreBtn = document.getElementById('loadMoreBtn');
        
        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                this.searchTerm = e.target.value;
                this.updateGrid();
            });
        }
        
        if (typeFilter) {
            typeFilter.addEventListener('change', (e) => {
                this.selectedType = e.target.value;
                this.updateGrid();
            });
        }
        
        if (loadMoreBtn) {
            loadMoreBtn.addEventListener('click', async () => {
                this.currentOffset += 20;
                const data = await PokemonAPI.getPokemonList(this.currentOffset, 20);
                this.allPokemon = [...this.allPokemon, ...data.results];
                this.updateGrid();
            });
        }
    },
    
    updateGrid() {
        const grid = document.getElementById('pokemonGrid');
        if (grid) {
            grid.innerHTML = this.renderPokemonCards(this.allPokemon);
        }
    }
};

// ============================================
// POKEMON DETAIL VIEW
// ============================================
const PokemonDetail = {
    async render(id) {
        try {
            const pokemon = await PokemonAPI.getPokemon(id);
            const isCaptured = Store.isCaptured(pokemon.id);
            const types = pokemon.types.map(t => t.type.name);
            
            // Calculate total stats
            const totalStats = pokemon.stats.reduce((sum, stat) => sum + stat.base_stat, 0);
            
            return `
                <div class="container mx-auto px-4 py-8 max-w-4xl">
                    <a href="#/" class="inline-flex items-center text-blue-500 hover:text-blue-600 mb-6">
                        <i class="fas fa-arrow-left mr-2"></i> Volver al listado
                    </a>
                    
                    <div class="bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
                        <div class="md:flex">
                            <!-- Image Section -->
                            <div class="md:w-1/3 bg-gradient-to-b from-gray-50 dark:from-gray-700 p-8 flex items-center justify-center">
                                <img src="${pokemon.sprites?.other?.['official-artwork']?.front_default || pokemon.sprites?.front_default}" 
                                     alt="${pokemon.name}" 
                                     class="w-full max-w-xs object-contain pokemon-detail-image">
                            </div>
                            
                            <!-- Info Section -->
                            <div class="md:w-2/3 p-6">
                                <div class="flex justify-between items-start mb-4">
                                    <div>
                                        <h2 class="text-3xl font-bold text-gray-800 dark:text-white capitalize">
                                            ${pokemon.name}
                                        </h2>
                                        <p class="text-gray-500 dark:text-gray-400">#${String(pokemon.id).padStart(3, '0')}</p>
                                    </div>
                                    <div class="flex flex-wrap gap-1">
                                        ${types.map(type => `
                                            <span class="type-${type} text-xs px-3 py-1 rounded-full text-white font-medium capitalize">
                                                ${type}
                                            </span>
                                        `).join('')}
                                    </div>
                                </div>
                                
                                <!-- Stats -->
                                <div class="mb-6">
                                    <h3 class="text-lg font-semibold text-gray-800 dark:text-white mb-2">Estadísticas</h3>
                                    ${pokemon.stats.map(stat => {
                                        const statName = stat.stat.name;
                                        const statValue = stat.base_stat;
                                        const percentage = (statValue / 255) * 100;
                                        return `
                                            <div class="mb-2">
                                                <div class="flex justify-between text-sm">
                                                    <span class="text-gray-600 dark:text-gray-400 capitalize">${statName.replace('-', ' ')}</span>
                                                    <span class="text-gray-800 dark:text-white font-semibold">${statValue}</span>
                                                </div>
                                                <div class="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                                                    <div class="stat-bar h-full bg-blue-500 rounded-full" style="width: ${percentage}%"></div>
                                                </div>
                                            </div>
                                        `;
                                    }).join('')}
                                    <div class="mt-2 text-right text-sm text-gray-600 dark:text-gray-400">
                                        Total: <span class="font-semibold text-gray-800 dark:text-white">${totalStats}</span>
                                    </div>
                                </div>
                                
                                <!-- Additional Info -->
                                <div class="grid grid-cols-2 gap-4 mb-6">
                                    <div class="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg">
                                        <p class="text-sm text-gray-500 dark:text-gray-400">Altura</p>
                                        <p class="text-lg font-semibold text-gray-800 dark:text-white">${pokemon.height / 10} m</p>
                                    </div>
                                    <div class="bg-gray-50 dark:bg-gray-700 p-3 rounded-lg">
                                        <p class="text-sm text-gray-500 dark:text-gray-400">Peso</p>
                                        <p class="text-lg font-semibold text-gray-800 dark:text-white">${pokemon.weight / 10} kg</p>
                                    </div>
                                </div>
                                
                                <!-- Abilities -->
                                <div class="mb-6">
                                    <h3 class="text-lg font-semibold text-gray-800 dark:text-white mb-2">Habilidades</h3>
                                    <div class="flex flex-wrap gap-2">
                                        ${pokemon.abilities.map(a => `
                                            <span class="bg-gray-200 dark:bg-gray-600 px-3 py-1 rounded-full text-sm text-gray-700 dark:text-gray-200 capitalize">
                                                ${a.ability.name.replace('-', ' ')}
                                                ${a.is_hidden ? '<span class="text-xs text-gray-500">(oculta)</span>' : ''}
                                            </span>
                                        `).join('')}
                                    </div>
                                </div>
                                
                                <!-- Capture Button -->
                                <button id="captureBtn" 
                                        class="w-full ${isCaptured ? 'bg-red-500 hover:bg-red-600' : 'bg-green-500 hover:bg-green-600'} text-white font-bold py-3 px-6 rounded-lg transition-colors">
                                    <i class="fas ${isCaptured ? 'fa-times' : 'fa-plus'} mr-2"></i>
                                    ${isCaptured ? 'Liberar Pokémon' : '¡Capturar Pokémon!'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;
        } catch (error) {
            return Router.renderError('No se pudo cargar el Pokémon');
        }
    }
};

// ============================================
// POKEDEX VIEW
// ============================================
const Pokedex = {
    async render() {
        const captured = Store.getCapturedPokemon();
        
        if (captured.length === 0) {
            return `
                <div class="container mx-auto px-4 py-8">
                    <h1 class="text-4xl font-bold text-gray-800 dark:text-white mb-8 text-center">
                        <i class="fas fa-book text-yellow-500"></i> Mi Pokédex
                    </h1>
                    <div class="text-center py-12">
                        <i class="fas fa-pokeball text-6xl text-gray-300 dark:text-gray-600 mb-4"></i>
                        <p class="text-xl text-gray-600 dark:text-gray-400">No has capturado ningún Pokémon aún</p>
                        <a href="#/" class="inline-block mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                            ¡Ve a capturar algunos!
                        </a>
                    </div>
                </div>
            `;
        }
        
        return `
            <div class="container mx-auto px-4 py-8">
                <h1 class="text-4xl font-bold text-gray-800 dark:text-white mb-8 text-center">
                    <i class="fas fa-book text-yellow-500"></i> Mi Pokédex (${captured.length})
                </h1>
                
                <div class="pokemon-grid">
                    ${captured.map(pokemon => {
                        const types = pokemon.types.map(t => t.type.name);
                        return `
                            <div class="pokemon-card bg-white dark:bg-gray-800 rounded-xl shadow-lg overflow-hidden">
                                <div class="relative p-4 bg-gradient-to-b from-gray-50 dark:from-gray-700 to-transparent">
                                    <img src="${pokemon.sprite}" 
                                         alt="${pokemon.name}" 
                                         class="w-full h-32 object-contain">
                                </div>
                                <div class="p-4">
                                    <div class="flex justify-between items-start mb-2">
                                        <h3 class="text-lg font-semibold text-gray-800 dark:text-white capitalize">
                                            ${pokemon.name}
                                        </h3>
                                        <span class="text-sm text-gray-500 dark:text-gray-400">#${String(pokemon.id).padStart(3, '0')}</span>
                                    </div>
                                    <div class="flex flex-wrap gap-1 mb-3">
                                        ${types.map(type => `
                                            <span class="type-${type} text-xs px-2 py-1 rounded-full text-white font-medium capitalize">
                                                ${type}
                                            </span>
                                        `).join('')}
                                    </div>
                                    <button data-release="${pokemon.id}" 
                                            class="w-full text-center px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors text-sm">
                                        <i class="fas fa-times mr-1"></i> Liberar
                                    </button>
                                </div>
                            </div>
                        `;
                    }).join('')}
                </div>
            </div>
        `;
    },
    
    attachEventListeners() {
        document.querySelectorAll('[data-release]').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const id = parseInt(e.target.closest('button').dataset.release);
                if (confirm('¿Estás seguro de que quieres liberar a este Pokémon?')) {
                    Store.removeCapturedPokemon(id);
                    Router.navigate('#/pokedex');
                }
            });
        });
    }
};

// ============================================
// BATTLE VIEW
// ============================================
const Battle = {
    playerPokemon: null,
    enemyPokemon: null,
    playerHP: 0,
    enemyHP: 0,
    maxPlayerHP: 0,
    maxEnemyHP: 0,
    battleLog: [],
    isPlayerTurn: true,
    isBattleActive: false,
    
    async render() {
        const captured = Store.getCapturedPokemon();
        
        if (captured.length === 0) {
            return `
                <div class="container mx-auto px-4 py-8">
                    <h1 class="text-4xl font-bold text-gray-800 dark:text-white mb-8 text-center">
                        <i class="fas fa-fist-raised text-red-500"></i> Modo Batalla
                    </h1>
                    <div class="text-center py-12">
                        <i class="fas fa-exclamation-triangle text-6xl text-yellow-500 mb-4"></i>
                        <p class="text-xl text-gray-600 dark:text-gray-400">¡Necesitas Pokémon capturados para batallar!</p>
                        <a href="#/" class="inline-block mt-4 px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                            Ir a capturar Pokémon
                        </a>
                    </div>
                </div>
            `;
        }
        
        // Select first captured Pokémon as player's Pokémon
        this.playerPokemon = await PokemonAPI.getPokemon(captured[0].id);
        this.enemyPokemon = await PokemonAPI.getRandomPokemon();
        
        // Initialize HP
        this.maxPlayerHP = this.playerPokemon.stats.find(s => s.stat.name === 'hp').base_stat;
        this.maxEnemyHP = this.enemyPokemon.stats.find(s => s.stat.name === 'hp').base_stat;
        this.playerHP = this.maxPlayerHP;
        this.enemyHP = this.maxEnemyHP;
        this.battleLog = [];
        this.isPlayerTurn = true;
        this.isBattleActive = true;
        
        return this.renderBattleScene();
    },
    
    renderBattleScene() {
        const playerTypes = this.playerPokemon.types.map(t => t.type.name);
        const enemyTypes = this.enemyPokemon.types.map(t => t.type.name);
        
        return `
            <div class="container mx-auto px-4 py-8 max-w-6xl">
                <h1 class="text-4xl font-bold text-gray-800 dark:text-white mb-8 text-center">
                    <i class="fas fa-fist-raised text-red-500"></i> Modo Batalla
                </h1>
                
                <div class="battle-scene p-6">
                    <!-- Enemy Pokémon -->
                    <div class="flex justify-end mb-8">
                        <div class="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-lg max-w-xs">
                            <div class="flex items-center space-x-4">
                                <img src="${this.enemyPokemon.sprites?.front_default}" 
                                     alt="${this.enemyPokemon.name}" 
                                     class="w-20 h-20 object-contain">
                                <div class="flex-1">
                                    <h3 class="font-bold text-gray-800 dark:text-white capitalize">${this.enemyPokemon.name}</h3>
                                    <div class="mt-1">
                                        <div class="flex justify-between text-sm">
                                            <span class="text-gray-600 dark:text-gray-400">HP</span>
                                            <span class="text-gray-800 dark:text-white" id="enemyHPText">${this.enemyHP}/${this.maxEnemyHP}</span>
                                        </div>
                                        <div class="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                                            <div id="enemyHPBar" class="health-bar h-full ${this.getHealthColor(this.enemyHP, this.maxEnemyHP)} rounded-full" 
                                                 style="width: ${(this.enemyHP / this.maxEnemyHP) * 100}%">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    
                    <!-- Player Pokémon -->
                    <div class="flex justify-start">
                        <div class="bg-white dark:bg-gray-800 rounded-lg p-4 shadow-lg max-w-xs">
                            <div class="flex items-center space-x-4">
                                <img src="${this.playerPokemon.sprites?.front_default}" 
                                     alt="${this.playerPokemon.name}" 
                                     class="w-20 h-20 object-contain">
                                <div class="flex-1">
                                    <h3 class="font-bold text-gray-800 dark:text-white capitalize">${this.playerPokemon.name}</h3>
                                    <div class="mt-1">
                                        <div class="flex justify-between text-sm">
                                            <span class="text-gray-600 dark:text-gray-400">HP</span>
                                            <span class="text-gray-800 dark:text-white" id="playerHPText">${this.playerHP}/${this.maxPlayerHP}</span>
                                        </div>
                                        <div class="w-full h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
                                            <div id="playerHPBar" class="health-bar h-full ${this.getHealthColor(this.playerHP, this.maxPlayerHP)} rounded-full" 
                                                 style="width: ${(this.playerHP / this.maxPlayerHP) * 100}%">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                
                <!-- Battle Log -->
                <div class="battle-log mt-4">
                    <div id="battleLogContent">
                        ${this.battleLog.map(msg => `<p class="text-gray-300 text-sm">${msg}</p>`).join('')}
                    </div>
                </div>
                
                <!-- Action Buttons -->
                <div class="grid grid-cols-2 gap-4 mt-4">
                    <button id="attackBtn" class="px-6 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors">
                        <i class="fas fa-bolt mr-2"></i> Ataque Básico
                    </button>
                    <button id="specialBtn" class="px-6 py-3 bg-purple-500 text-white rounded-lg hover:bg-purple-600 transition-colors">
                        <i class="fas fa-star mr-2"></i> Ataque Especial
                    </button>
                </div>
            </div>
        `;
    },
    
    getHealthColor(current, max) {
        const percentage = (current / max) * 100;
        if (percentage > 50) return 'bg-green-500';
        if (percentage > 25) return 'bg-yellow-500';
        return 'bg-red-500';
    },
    
    attachEventListeners() {
        document.getElementById('attackBtn')?.addEventListener('click', () => this.playerAttack(false));
        document.getElementById('specialBtn')?.addEventListener('click', () => this.playerAttack(true));
    },
    
    async playerAttack(isSpecial) {
        if (!this.isBattleActive || !this.isPlayerTurn) return;
        
        this.isPlayerTurn = false;
        const damage = isSpecial ? 
            Math.floor(Math.random() * 30) + 20 : 
            Math.floor(Math.random() * 20) + 10;
        
        this.enemyHP = Math.max(0, this.enemyHP - damage);
        this.updateHPBars();
        
        const attackName = isSpecial ? 'Ataque Especial' : 'Ataque Básico';
        this.addBattleLog(`${this.playerPokemon.name} usó ${attackName}!`);
        this.addBattleLog(`¡${this.enemyPokemon.name} recibió ${damage} puntos de daño!`);
        
        // Play sound effect
        this.playSound(isSpecial ? 800 : 600);
        
        if (this.enemyHP <= 0) {
            this.battleVictory();
            return;
        }
        
        // Enemy turn
        setTimeout(() => this.enemyTurn(), 1000);
    },
    
    async enemyTurn() {
        if (!this.isBattleActive) return;
        
        const damage = Math.floor(Math.random() * 15) + 5;
        this.playerHP = Math.max(0, this.playerHP - damage);
        this.updateHPBars();
        
        const attacks = ['Impactrueno', 'Llamarada', 'Hidrobomba', 'Terremoto'];
        const attack = attacks[Math.floor(Math.random() * attacks.length)];
        this.addBattleLog(`${this.enemyPokemon.name} usó ${attack}!`);
        this.addBattleLog(`¡${this.playerPokemon.name} recibió ${damage} puntos de daño!`);
        
        // Play sound effect
        this.playSound(400);
        
        if (this.playerHP <= 0) {
            this.battleDefeat();
            return;
        }
        
        this.isPlayerTurn = true;
    },
    
    updateHPBars() {
        const playerBar = document.getElementById('playerHPBar');
        const enemyBar = document.getElementById('enemyHPBar');
        const playerText = document.getElementById('playerHPText');
        const enemyText = document.getElementById('enemyHPText');
        
        if (playerBar) {
            playerBar.style.width = `${(this.playerHP / this.maxPlayerHP) * 100}%`;
            playerBar.className = `health-bar h-full ${this.getHealthColor(this.playerHP, this.maxPlayerHP)} rounded-full`;
        }
        if (enemyBar) {
            enemyBar.style.width = `${(this.enemyHP / this.maxEnemyHP) * 100}%`;
            enemyBar.className = `health-bar h-full ${this.getHealthColor(this.enemyHP, this.maxEnemyHP)} rounded-full`;
        }
        if (playerText) playerText.textContent = `${this.playerHP}/${this.maxPlayerHP}`;
        if (enemyText) enemyText.textContent = `${this.enemyHP}/${this.maxEnemyHP}`;
    },
    
    addBattleLog(message) {
        this.battleLog.push(message);
        const logContent = document.getElementById('battleLogContent');
        if (logContent) {
            const p = document.createElement('p');
            p.className = 'text-gray-300 text-sm';
            p.textContent = message;
            logContent.appendChild(p);
            logContent.scrollTop = logContent.scrollHeight;
        }
    },
    
    battleVictory() {
        this.isBattleActive = false;
        this.addBattleLog(`🎉 ¡${this.playerPokemon.name} ha ganado la batalla!`);
        this.showBattleResult(true);
    },
    
    battleDefeat() {
        this.isBattleActive = false;
        this.addBattleLog(`💔 ${this.playerPokemon.name} ha perdido la batalla...`);
        this.showBattleResult(false);
    },
    
    showBattleResult(victory) {
        const modal = document.createElement('div');
        modal.className = 'fixed inset-0 modal-overlay flex items-center justify-center z-50';
        modal.innerHTML = `
            <div class="bg-white dark:bg-gray-800 rounded-xl p-8 max-w-md w-full mx-4 shadow-2xl">
                <div class="text-center">
                    <i class="fas ${victory ? 'fa-trophy text-yellow-500' : 'fa-frown text-red-500'} text-6xl mb-4"></i>
                    <h2 class="text-2xl font-bold text-gray-800 dark:text-white mb-2">
                        ${victory ? '¡Victoria!' : 'Derrota'}
                    </h2>
                    <p class="text-gray-600 dark:text-gray-400 mb-6">
                        ${victory ? '¡Has ganado la batalla! ¡Tu Pokémon es increíble!' : '¡No te rindas! Entrena más a tu Pokémon.'}
                    </p>
                    <div class="flex gap-4">
                        <button onclick="this.closest('.modal-overlay').remove()" 
                                class="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition-colors">
                            Cerrar
                        </button>
                        <button onclick="location.reload()" 
                                class="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors">
                            Nueva Batalla
                        </button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
    },
    
    playSound(frequency) {
        try {
            const audioContext = new (window.AudioContext || window.webkitAudioContext)();
            const oscillator = audioContext.createOscillator();
            const gainNode = audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(audioContext.destination);
            
            oscillator.frequency.value = frequency;
            oscillator.type = 'square';
            gainNode.gain.value = 0.1;
            
            oscillator.start();
            setTimeout(() => oscillator.stop(), 200);
        } catch (e) {
            // Silently fail if audio is not supported
        }
    }
};

// ============================================
// THEME TOGGLE
// ============================================
function setupThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    const html = document.documentElement;
    
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
        html.classList.remove('dark');
        themeToggle.querySelector('i').className = 'fas fa-sun';
    }
    
    themeToggle.addEventListener('click', () => {
        html.classList.toggle('dark');
        const isDark = html.classList.contains('dark');
        themeToggle.querySelector('i').className = isDark ? 'fas fa-moon' : 'fas fa-sun';
        localStorage.setItem('theme', isDark ? 'dark' : 'light');
    });
}

// ============================================
// NAVIGATION SETUP
// ============================================
function setupNavigation() {
    document.querySelectorAll('[data-nav]').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const href = link.getAttribute('href');
            window.location.hash = href.substring(1);
            Router.navigate(href);
        });
    });
}

// ============================================
// INITIALIZATION
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    Store.init();
    Router.init();
    setupThemeToggle();
    setupNavigation();
    
    // Capture button handler (delegated)
    document.addEventListener('click', (e) => {
        const captureBtn = e.target.closest('#captureBtn');
        if (captureBtn) {
            const id = parseInt(window.location.hash.split('/')[2]);
            if (Store.isCaptured(id)) {
                Store.removeCapturedPokemon(id);
            } else {
                PokemonAPI.getPokemon(id).then(pokemon => {
                    Store.addCapturedPokemon(pokemon);
                    // Shake animation
                    const img = document.querySelector('.pokemon-detail-image');
                    if (img) {
                        img.classList.add('shake-animation');
                        setTimeout(() => img.classList.remove('shake-animation'), 500);
                    }
                });
            }
            // Refresh the view
            Router.navigate(`#/pokemon/${id}`);
        }
    });
});