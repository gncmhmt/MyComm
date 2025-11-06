<template>
    <div class="navbar bg-neutral text-neutral-content">
        <div class="navbar-start">
            <NuxtLink class="btn btn-ghost text-xl" to="/">MyComm</NuxtLink>
        </div>
        <div class="navbar-end space-x-4">
            <button @click="colorMode.preference = 'dark'" v-if="colorMode.preference === 'light'" class="tooltip tooltip-left" data-tip="switch to dark mode">
                <Icon name="ic:outline-wb-sunny" size="1.5em"/>
            </button>            
            <button @click="colorMode.preference = 'light'" v-else class="tooltip tooltip-left" data-tip="switch to light mode">
                <Icon name="ic:baseline-nightlight" size="1.5em"/>
            </button>
            <button @click.prevent="signOutUser" class="font-extrabold btn btn-ghost">
                Sign Out
            </button>   
        </div>
</div>
</template>

<script setup>
const colorMode = useColorMode();
const { auth } = useSupabaseClient()
const router = useRouter()



const signOutUser = async() => {
    await auth.signOut()
    router.push('/login')
}
</script>