export const useProductsStore = defineStore('products', () => {
    const products = ref([])
    const integration = ref('trendyol')

    const setProducts = (data) => {
      products.value = data
    }
  
    return { products,integration, setProducts }
  })