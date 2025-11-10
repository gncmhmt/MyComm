<template>
  <div>
    <div
      role="alert"
      class="alert alert-warning mt-1"
      v-if="productsStore.products.length"
    >
      <Icon name="ic:baseline-notifications-active" size="1.5em" />
      <span>
        You can re-download the latest data
        <a
          class="link link-primary"
          @click="exportFile(productsStore.products, productsStore.integration)"
        >
          here
        </a>
      </span>
    </div>

    <div class="container mx-auto">
      <div class="grid grid-cols-3 gap-4 justify-center items-center pt-20">
        <!-- TEXTAREA -->
        <label class="form-control col-span-2">
          <div class="label">
            <span class="label-text">Links:</span>
            <span class="label-text-alt">{{ urlArray.length }} links found</span>
          </div>
          <textarea
            ref="textarea"
            class="textarea textarea-bordered h-48"
            :disabled="loading"
            v-model="productUrls"
            placeholder="Paste links. For example:
https://www.example.com/1
https://www.example.com/2
or space separated"
          ></textarea>
        </label>

        <!-- SELECT -->
        <div class="col-span-1">
          <label class="form-control w-full max-w-xs">
            <div class="label">
              <span class="label-text">Choose Integration:</span>
            </div>
            <select
              class="select select-bordered"
              v-model="productsStore.integration"
              :disabled="loading"
            >
              <optgroup
                v-for="category in integrationOptions"
                :key="category.category"
                :label="category.category"
              >
                <option
                  v-for="integration in category.options"
                  :key="integration.value"
                  :value="integration.value"
                >
                  {{ integration.text }}
                </option>
              </optgroup>
            </select>
          </label>
        </div>

        <!-- START BUTTON -->
        <div class="flex justify-center items-center col-span-3">
          <button
            v-if="loading"
            class="btn btn-outline w-1/2 btn-disabled"
          >
            Parsing {{ index }} / {{ urlArray.length }}
            <span class="loading loading-dots"></span>
          </button>

          <button
            v-else
            class="btn btn-outline btn-success w-1/2"
            @click="startScrape"
            :disabled="isButtonDisabled"
          >
            Start
            <Icon name="ic:baseline-favorite" size="1.5em" />
          </button>
        </div>
      </div>
    </div>

    <!-- QUICK BUTTONS -->
    <div class="grid grid-cols-2 gap-4 mt-4">
      <button
        class="btn btn-outline btn-info"
        @click="startGstarScrape"
        :disabled="loading"
      >
        GSTAR
        <Icon name="ic:baseline-store" size="1.5em" />
      </button>
    </div>
  </div>
</template>

<script setup>
const productsStore = useProductsStore()
const router = useRouter?.() ?? null // in case you want to use router.push

const integrationOptions = ref([
  {
    category: 'Homepage',
    options: [{ text: 'Gstar', value: 'gstar' }],
  },
])

// user input
const productUrls = ref('')

// make it robust: split by newline, space, or comma
const urlArray = computed(() => {
  if (!productUrls.value) return []
  return productUrls.value
    .split(/[\n\r\s,]+/)
    .map((u) => u.trim())
    .filter(Boolean)
})

// disable if no links or already loading
const loading = ref(false)
const isButtonDisabled = computed(() => loading.value || urlArray.value.length === 0)

// progress
const index = ref(0)

// collected products
const productsArray = ref([])

// hardcoded GSTAR links (flat)
const gstarUrls = ref([
 'https://www.g-star.com/de_de',
'https://www.g-star.com/de_de',
'https://www.g-star.com/en_de',
'https://www.g-star.com/en_au',
'https://www.g-star.com/de_at',
'https://www.g-star.com/en_at',
'https://www.g-star.com/en_nl',
'https://www.g-star.com/nl_nl',
'https://www.g-star.com/en_ae',
'https://www.g-star.com/fr_be',
'https://www.g-star.com/en_be',
'https://www.g-star.com/nl_be',
'https://www.g-star.com/en_bg',
'https://www.g-star.com/fr_ca',
'https://www.g-star.com/en_ca',
'https://www.g-star.com/de_ch',
'https://www.g-star.com/fr_ch',
'https://www.g-star.com/en_ch',
'https://www.g-star.com/en_cy',
'https://www.g-star.com/en_cz',
'https://www.g-star.com/en_dk',
'https://www.g-star.com/en_ee',
'https://www.g-star.com/es_es',
'https://www.g-star.com/en_es',
'https://www.g-star.com/en_fi',
'https://www.g-star.com/fr_fr',
'https://www.g-star.com/en_fr',
'https://www.g-star.com/en_gb',
'https://www.g-star.com/en_gr',
'https://www.g-star.com/en_hk',
'https://www.g-star.com/en_hr',
'https://www.g-star.com/en_ie',
'https://www.g-star.com/en_il',
'https://www.g-star.com/en_it',
'https://www.g-star.com/en_jp',
'https://www.g-star.com/ja_jp',
'https://www.g-star.com/en_lt',
'https://www.g-star.com/en_lu',
'https://www.g-star.com/en_lv',
'https://www.g-star.com/en_mo',
'https://www.g-star.com/en_no',
'https://www.g-star.com/en_nz',
'https://www.g-star.com/en_pl',
'https://www.g-star.com/en_pt',
'https://www.g-star.com/en_ro',
'https://www.g-star.com/en_sa',
'https://www.g-star.com/en_se',
'https://www.g-star.com/en_sg',
'https://www.g-star.com/en_si',
'https://www.g-star.com/en_sk',
'https://www.g-star.com/en_tw',
'https://www.g-star.com/en_us',
'https://www.g-star.com/en_za',
'https://www.g-star.com/en_hu'
])

const startScrape = async () => {
  if (!urlArray.value.length) return

  loading.value = true
  index.value = 0
  productsArray.value = []

  for (const url of urlArray.value) {
    try {
      index.value += 1

      const products = await $fetch(`api/${productsStore.integration}`, {
        method: 'POST',
        body: { url },
      })

      products.productData.forEach((p) => productsArray.value.push(p))
    } catch (error) {
      console.error(error)
      // reset and stop on error
      index.value = 0
      loading.value = false
      productsArray.value = []
      return
    }
  }

  // save to store
  productsStore.setProducts(productsArray.value)

  // reset ui
  index.value = 0
  loading.value = false
  productUrls.value = ''
  productsArray.value = []

  // go to results
  if (typeof navigateTo === 'function') {
    await navigateTo('/results')
  } else if (router) {
    router.push('/results')
  }
}

// *** THIS WAS MISSING ***
const startGstarScrape = async () => {
  loading.value = true
  index.value = 0
  productsArray.value = []
  productsStore.integration = 'gstar'

  for (const url of gstarUrls.value) {
    try {
      index.value += 1

      const products = await $fetch('api/gstar', {
        method: 'POST',
        body: { url },
      })

      products.productData.forEach((p) => productsArray.value.push(p))
    } catch (error) {
      console.error(error)
      index.value = 0
      loading.value = false
      productsArray.value = []
      return
    }
  }

  productsStore.setProducts(productsArray.value)
  index.value = 0
  loading.value = false
  productsArray.value = []

  if (typeof navigateTo === 'function') {
    await navigateTo('/results')
  } else if (router) {
    router.push('/results')
  }
}
</script>
