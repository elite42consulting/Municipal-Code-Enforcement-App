<script lang="ts" setup>
import navigationItems, {type INavigation} from "@/router/navigation";
import {useUserStore} from "@/store/user.store";
import PageToolbar from "@/components/page-toolbar.vue";

//The officer dashboard (GET /case/dashboard, reinspection-due first) lands with
//the case screens — see docs/ui-implementation-plan.md. Until then this is a
//plain launcher showing only the sections the signed-in user can reach.
const userStore = useUserStore()

const title: string = 'Code Enforcement'

const sections = computed((): INavigation[] =>
  navigationItems.filter(item => item.path !== '/' && (userStore.user?.canViewNavigationItem(item) ?? false))
)
</script>

<template>
  <page-toolbar :title="title"></page-toolbar>

  <v-container>
    <v-row>
      <v-col v-for="section in sections" :key="section.path" cols="12" sm="6" md="4">
        <v-card :to="section.path" variant="tonal">
          <v-card-item :prepend-icon="section.mdiIcon" :title="section.text"></v-card-item>
        </v-card>
      </v-col>
    </v-row>

    <v-alert v-if="sections.length==0" type="info" class="mt-4">
      Your account has no code enforcement roles yet. Ask an administrator to assign you to a
      municipality as an officer or clerk.
    </v-alert>
  </v-container>
</template>

<route lang="json">
{
"meta": {
"requiresAuth": true,
"requiredRoles": []
}
}
</route>
