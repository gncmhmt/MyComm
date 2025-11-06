<template>
    <div class="card w-full border bg-base-100 shadow-xl m-1">
        <div class="flex px-3 py-3.5 border-b border-gray-200 dark:border-gray-700">
            
            <UInput v-model="q" placeholder="Filter rows.." class="w-full md:w-48" />

            <button class="ml-auto tooltip tooltip-left" data-tip="Download" @click="exportFile(products, productsStore.integration)">
                <Icon name="mdi:file-excel" size="2em" />
            </button>

        </div>
        <div class="p-1">
            <UTable :rows="filteredRows" class="h-screen " />
        </div>
    </div>
</template>

<script setup>
import { onMounted } from 'vue'
import { writeFileXLSX, utils } from 'xlsx'

const productsStore = useProductsStore()
const temp = productsStore.products
const products = temp.sort((a, b) => Object.keys(b).length - Object.keys(a).length)
const q = ref('')

const filteredRows = computed(() => {
    if (!q.value) {
        return products
    }

    return products.filter((product) => {
        return Object.values(product).some((value) => {
            return String(value).toLowerCase().includes(q.value.toLowerCase())
        })
    })
})

onMounted(() => {
    exportFile(products, productsStore.integration)
})

function exportFile(products, integration) {
    let yourDate = new Date();
    const offset = yourDate.getTimezoneOffset();
    yourDate = new Date(yourDate.getTime() - offset * 60 * 1000);
    const date = yourDate.toISOString().split("T")[0];
  
    /* generate worksheet from state */
    const ws = utils.json_to_sheet(products);
    /* create workbook and append worksheet */
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, "Products");
    /* export to XLSX */
    writeFileXLSX(wb, `${integration}-${date}.xlsx`);
}
</script>
